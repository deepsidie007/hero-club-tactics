import React,{useEffect,useRef,useState} from "react";
import {BattleConnection,type BattleScope,type BattleSyncState} from "./battleSync356";
import "./connection356.css";
const initial:BattleSyncState={snapshot:null,link:"connecting",message:"",busy:true};
export function useBattleConnection(enabled:boolean,path:string,scope:BattleScope,slot:number,api:(path:string,body?:object)=>Promise<any>){
 const [state,setState]=useState(initial),ref=useRef<BattleConnection|null>(null);
 const number=scope.seasonNumber,fixture=scope.fixtureId;
 useEffect(()=>{
  if(!enabled)return;
  setState(initial);
  const key="hct356:pending:"+path+":"+slot+":"+number+":"+fixture;
  const store={read:()=>JSON.parse(sessionStorage.getItem(key)??"null"),write:(v:any)=>v?sessionStorage.setItem(key,JSON.stringify(v)):sessionStorage.removeItem(key)};
  const connection=new BattleConnection(api,path,{seasonNumber:number,fixtureId:fixture},store,setState,()=>navigator.onLine!==false);
  ref.current=connection;
  const poll=()=>{if(!document.hidden)void connection.poll()};
  const wake=()=>void connection.poll(true),offline=()=>connection.disconnected();
  const timer=setInterval(poll,2500);
  window.addEventListener("online",wake);window.addEventListener("offline",offline);window.addEventListener("focus",wake);document.addEventListener("visibilitychange",poll);
  void connection.poll();
  return()=>{connection.stop();ref.current=null;clearInterval(timer);window.removeEventListener("online",wake);window.removeEventListener("offline",offline);window.removeEventListener("focus",wake);document.removeEventListener("visibilitychange",poll)};
 },[enabled,path,number,fixture,slot,api]);
 return {state,send:(body:{action:string;target?:number;lineup?:unknown;movePath?:number[]},version:number)=>ref.current?.submit(body,crypto.randomUUID(),version)??Promise.resolve(false),retry:()=>ref.current?.poll(true)};
}
export function BattleLink({state,retry,exit}:{state:BattleSyncState;retry:()=>void;exit:()=>void}){
 const label={connecting:"连接战场",connected:"已同步",offline:"网络断开",recovering:"重新同步",pending:"操作确认中",auth:"登录或权限异常",ended:"赛事已切换"}[state.link];
 return <aside className={"battle-link356 "+state.link} role="status" aria-live="polite"><span className="link-dot356"/><b>{label}</b>{state.message&&<small>{state.message}</small>}{state.link!=="connected"&&state.link!=="ended"&&<button onClick={retry}>立即重连</button>}{(state.link==="ended"||state.link==="auth")&&<button onClick={exit}>返回赛事中心</button>}</aside>;
}
