// Scope every competitive battle command and snapshot to its season and fixture.
// Server and client share the same identity check; the server remains authoritative.
export type BattleScope={seasonNumber:number;fixtureId:number};
export const sameBattle=(a:any,b:BattleScope)=>a!=null&&a.seasonNumber===b.seasonNumber&&a.fixtureId===b.fixtureId;
export function requireBattleScope(body:any,seasonNumber:number,fixtureId:number|undefined){
 if(!Number.isSafeInteger(fixtureId)||!sameBattle(body,{seasonNumber,fixtureId:fixtureId!}))throw Error("赛事编号已变化，请返回赛季中心重新进入");
}
export class HttpError extends Error{
 constructor(public status:number,message:string){super(message);this.name="HttpError"}
}
export const definitiveRejection=(e:unknown)=>e instanceof HttpError&&[400,404,409,413,422].includes(e.status);
export type LinkState="connecting"|"connected"|"offline"|"recovering"|"pending"|"auth"|"ended";
export type BattleSyncState={snapshot:any;link:LinkState;message:string;busy:boolean};
type Api=(path:string,body?:object)=>Promise<any>;
type Pending=BattleScope&{requestId:string;version:number;action:string;target?:number;movePath?:number[];lineup?:unknown};
export type PendingStore={read:()=>Pending|null;write:(v:Pending|null)=>void};
// Preserve the exact original request, including target/path/version; never invent a new ID on timeout.
export class BattleConnection{
 private reading=false;private writing=false;private generation=0;private stopped=false;private pending:Pending|null;
 private snapshot:any=null;private link:LinkState="connecting";private message="";
 constructor(private api:Api,private path:string,private scope:BattleScope,private store:PendingStore,private notify:(s:BattleSyncState)=>void,private online:()=>boolean=()=>true){
  let p:Pending|null=null;try{p=store.read()}catch{}
  this.pending=p&&sameBattle(p,scope)&&typeof p.requestId==="string"&&Number.isSafeInteger(p.version)&&typeof p.action==="string"?p:null;
 }
 private lastEmission:BattleSyncState|null=null;
 private emit(){
  const next={snapshot:this.snapshot,link:this.link,message:this.message,busy:this.writing||!!this.pending||this.link!=="connected"};
  const prev=this.lastEmission;
  if(!this.stopped&&(!prev||prev.snapshot!==next.snapshot||prev.link!==next.link||prev.message!==next.message||prev.busy!==next.busy)){this.lastEmission=next;this.notify(next)}
 }
 private setLink(link:LinkState,message=""){this.link=link;this.message=message;this.emit()}
 private remember(p:Pending|null){this.pending=p;try{this.store.write(p)}catch{}}
 private accept(next:any,command?:Pending){
  if(next?.unchanged===true){
   if(command||!this.snapshot||this.snapshot.phase==="finished"||!sameBattle(next,this.scope)||next.version!==this.snapshot.version)throw Error("赛事增量状态不一致");
   this.setLink("connected");return;
  }
  // null is the server's explicit "no active or settled fixture" result.
  // Other malformed responses are ambiguous, never confirmation of a submitted command.
  if(next!==null&&(!next||!Number.isSafeInteger(next.seasonNumber)||next.seasonNumber<1||!Number.isSafeInteger(next.fixtureId)||next.fixtureId<1||!Number.isSafeInteger(next.version)||next.version<0||(next.phase==="finished"?![0,1,2].includes(next.winner):!Array.isArray(next.units))))throw Error("赛事状态不完整");
  if(!sameBattle(next,this.scope)){this.remember(null);this.setLink("ended","本场已不再进行，请返回赛季中心查看最新赛程。");return}
  if(command&&next.version<=command.version)throw Error("操作尚未得到新版本确认");
  const old=this.snapshot;
  if(!old||old.phase!=="finished"&&(next.phase==="finished"||next.version>=old.version))this.snapshot=next;
  this.setLink("connected");
 }
 private failure(e:unknown){
  if(e instanceof HttpError&&(e.status===401||e.status===403)){this.setLink("auth",e.message+"，请返回大厅重新登录或查看赛事权限。");return}
  if(!this.online())this.setLink(this.pending?"pending":"offline","网络已断开，赛事保留，未确认操作将在连接恢复后核对。");
  else this.setLink(this.pending?"pending":"recovering",this.pending?"操作结果待确认，正在使用原操作编号核对。":"连接异常，正在恢复服务器状态。");
 }
 async poll(force=false){
  if(this.stopped||this.writing||this.reading||this.link==="ended"||(!force&&this.link==="auth"))return;
  if(!this.online()){this.setLink(this.pending?"pending":"offline","网络已断开，赛事保留，不自动判负。");return}
  if(this.pending){await this.send();return}
  this.reading=true;const generation=this.generation;
  try{
   const local=this.snapshot;
   const path=!force&&local&&local.phase!=="finished"&&this.link==="connected"?this.path+"?"+new URLSearchParams({knownSeason:String(this.scope.seasonNumber),knownFixture:String(this.scope.fixtureId),knownVersion:String(local.version)}):this.path;
   const next=await this.api(path);if(!this.stopped&&generation===this.generation&&!this.writing)this.accept(next)}
  catch(e){if(!this.stopped&&generation===this.generation&&!this.writing)this.failure(e)}
  finally{this.reading=false}
 }
 async submit(body:Omit<Pending,keyof BattleScope|"requestId"|"version">,requestId:string,expectedVersion:number){
  if(this.stopped||this.writing||this.pending||!this.snapshot||this.snapshot.phase==="finished"||this.link!=="connected"||!this.online()||this.snapshot.version!==expectedVersion)return false;
  this.remember({...structuredClone(body),...this.scope,requestId,version:this.snapshot.version});
  return this.send();
 }
 private async send(){
  if(!this.pending||this.writing||this.stopped)return false;
  if(!this.online()){this.failure(Error("offline"));return false}
  this.writing=true;this.generation++;this.setLink("pending","正在确认操作…");
  const command=this.pending;
  try{
   const next=await this.api(this.path,command);
   if(this.stopped)return false;
   this.accept(next,command);this.remember(null);
   if(!this.online()&&this.link==="connected")this.setLink("offline","操作已确认，网络已断开，恢复后重新同步。");
   return this.link==="connected";
  }catch(e){
   if(this.stopped)return false;
   if(definitiveRejection(e)){this.remember(null);this.setLink("recovering",(e as Error).message+"；正在刷新战场。")}
   else this.failure(e);
   return false;
  }finally{this.writing=false;this.emit()}
 }
 disconnected(){this.generation++;if(!this.stopped&&this.link!=="ended")this.setLink(this.pending?"pending":"offline","网络已断开，赛事保留，不自动判负。")}
 stop(){this.stopped=true;this.generation++}
}

// Preparatory actions already use request IDs and server-side version checks.
// Retry at most once on ambiguous transport failure, using the exact same payload.
export async function retrySeasonRequest(api:Api,path:string,body:object){
 try{return await api(path,body)}catch(e){
  const uncertain=e instanceof HttpError?e.status>=500:e instanceof TypeError||e instanceof Error&&["AbortError","TimeoutError"].includes(e.name);
  if(!uncertain)throw e;
  return api(path,body);
 }
}
