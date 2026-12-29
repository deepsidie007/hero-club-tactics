import {EquipmentIcon} from "./EquipmentIcon346";
import React,{useEffect,useState,useRef} from "react";
import {slots,template,gearSummary,gearEffectLabel,type Loadout,type Gear} from "./equipment";
import {roster,unitStats} from "./hex";
import {heroImage} from "./BattleEffects";
import type {HeroBuild} from "./growth";
type Slot=typeof slots[number];
type Item={id:string;name:string;unlocked:number;mod?:Gear["mod"];listing?:string|null;deal_locked?:boolean;equipped_hero?:number|null;equipped_slot?:Slot;equipped_level?:number};
type Chosen=Record<string,{id:string;level:number}>;
const metrics=[["生命","hp"],["物攻","atk"],["法攻","matk"],["物防","def"],["法防","mdef"],["速度","spd"],["移动","mov"],["视野","vis"],["行动点","ap"]] as const;
function loadout(items:Item[],chosen:Chosen):Loadout{
 const result:Loadout={items:{}};
 for(const slot of slots){const i=items.find(i=>i.id===chosen[slot]?.id);if(i)result.items[slot]={name:i.name,unlocked:i.unlocked,level:chosen[slot].level,...(i.mod?{mod:i.mod}:{})}}
 return result;
}
export default function FormalGear({world,hero,build,initialSlot,api,close,save,serverError}:{world:any;hero:number;build:HeroBuild;initialSlot?:Slot;api:(p:string)=>Promise<any>;close:()=>void;save:(slots:Chosen)=>Promise<boolean>;serverError?:string}){
 const [items,I]=useState<Item[]>([]),[chosen,C]=useState<Chosen>({}),[original,O]=useState<Chosen>({}),[slot,S]=useState<Slot>(initialSlot??slots[0]),[error,E]=useState(""),[loaded,L]=useState(false),[busy,B]=useState(false),[retry,R]=useState(0);
 const dialog=useRef<HTMLDialogElement>(null),lock=useRef(false);
 useEffect(()=>{const el=dialog.current;el?.showModal();return()=>{if(el?.open)el.close()}},[]);
 useEffect(()=>{let active=true;L(false);E("");api("worlds/"+world.id+"/economy").then(d=>{if(!active)return;const own:Item[]=d.items;const equipped=Object.fromEntries(own.filter(i=>i.equipped_hero===hero&&i.equipped_slot).map(i=>[i.equipped_slot!,{id:i.id,level:i.equipped_level??0}]));I(own);C(equipped);O(equipped);L(true)}).catch(e=>{if(active)E(e.message)});return()=>{active=false}},[world.id,hero,retry]);
 const current=loadout(items,original),preview=loadout(items,chosen),stats=gearSummary(hero,preview),before=unitStats({id:hero,build:{...build,equipment:current}}),after=unitStats({id:hero,build:{...build,equipment:preview}});
 const eligible=items.filter(i=>template(i.name)?.[0]===slot&&!i.listing&&!i.deal_locked&&(i.equipped_hero==null||i.equipped_hero===hero));
 const selected=items.find(i=>i.id===chosen[slot]?.id),changed=slots.some(s=>original[s]?.id!==chosen[s]?.id||original[s]?.level!==chosen[s]?.level);
 const choose=(i?:Item)=>C(old=>{const next={...old};if(i)next[slot]={id:i.id,level:old[slot]?.id===i.id?old[slot].level:0};else delete next[slot];return next;});
 const safeClose=()=>{if(!lock.current)close()};
 return <dialog ref={dialog} className="permanent-gear348" aria-label="仓库装备配置" onCancel={e=>{e.preventDefault();safeClose()}}>
 <div className="permanent-gear-inner348">
 <header><img src={heroImage(hero)} alt=""/><div><small>永久英雄 · 正式仓库</small><h2>{roster[hero].name} · Lv.{build.level} 装备配置</h2></div><button autoFocus disabled={busy} onClick={safeClose}>关闭</button></header>
 <div className="permanent-gear-body348">
 {(error||serverError)&&<p role="alert">{error||serverError}{error&&!loaded&&<button onClick={()=>R(x=>x+1)}>重试</button>}</p>}
 {!loaded?<p>读取永久仓库…</p>:<>
 <div className="permanent-gear-grid348">
 <section><h3>英雄装备栏</h3><div className="gear-hero348"><img src={heroImage(hero)} alt={roster[hero].name}/><div><small>装备评分</small><strong>{stats.score}/100</strong><progress max={100} value={Math.min(100,stats.score)}/></div></div>
 <div className="permanent-slots348">{slots.map(s=>{const i=items.find(x=>x.id===chosen[s]?.id);return <button key={s} aria-label={"选择"+s+"槽"} aria-pressed={slot===s} disabled={busy} onClick={()=>S(s)}><EquipmentIcon name={i?.name} slot={s}/><span><small>{s}</small><b>{i?i.name:"未穿戴"}</b>{i&&<small>+{chosen[s].level}</small>}</span></button>})}</div></section>
 <section className="permanent-warehouse348"><h3>{slot} · 可穿戴仓库</h3><p>仅显示实际持有、部位匹配、未挂牌且未绑定其他英雄的装备。</p><div className="permanent-choices348"><button aria-pressed={!selected} disabled={busy} onClick={()=>choose()}>卸下 / 未装备</button>{eligible.map(i=>{const t=template(i.name)!;return <button key={i.id} aria-pressed={selected?.id===i.id} disabled={busy} onClick={()=>choose(i)}><EquipmentIcon name={i.name} slot={slot}/><span><b>{i.name} · {t[2]}</b><small>{t[3]} · 已解锁 +{i.unlocked}{i.mod?" · 已改造":""}</small><small>{i.equipped_hero===hero?"当前绑定本英雄":"仓库独立实例"}</small></span></button>})}</div>{!eligible.length&&<p>没有可用的{slot}，请到装备商店、锻造工坊或交易市场获取。</p>}{selected&&<label>启用强化 <select aria-label="启用强化" disabled={busy} value={chosen[slot].level} onChange={e=>{const level=Number(e.target.value);C(prev=>({...prev,[slot]:{id:selected.id,level}}))}}>{Array.from({length:selected.unlocked+1},(_,i)=><option key={i} value={i}>+{i}</option>)}</select></label>}</section>
 <section className="permanent-comparison348"><h3>穿戴前后属性</h3><div className="gear-compare-head348"><span>属性</span><span>当前</span><span>预览</span><span>变化</span></div>{metrics.map(([label,k])=>{const diff=after[k]-before[k];return <div className="gear-compare-row348" key={k}><span>{label}</span><b>{before[k]}</b><b>{after[k]}</b><strong className={diff>0?"gear-up348":diff<0?"gear-down348":""}>{diff>0?"+":""}{diff}</strong></div>})}<h3>套装与效果</h3><p>常驻固定穿透：物 {stats.bonus.phys} / 法 {stats.bonus.magic}；每击最多3。韧性 {stats.bonus.tenacity}%（抗性公式待接入）</p><p>{Object.entries(stats.sets).map(([name,count])=>name+" "+count+"件").join(" · ")||"无套装"}</p><p>{stats.effects.map(gearEffectLabel).join(" · ")||"无额外特效"}</p>{stats.issues.map(issue=><p key={issue} role="alert" className="gear-down348">{issue}</p>)}</section>
 </div></>}
 </div>
 <footer><small>换装本身不扣金币，确认后立即写入永久存档。已穿戴装备需卸下后才能强化、出售或挂牌。</small><button disabled={!loaded||busy||!changed} onClick={()=>C(original)}>撤销修改</button><button disabled={!loaded||busy||!changed||!!stats.issues.length} onClick={async()=>{if(lock.current)return;lock.current=true;B(true);E("");try{if(!await save(chosen))E("配装未保存，请核对服务器提示或重新打开仓库。")}catch(e){E((e as Error).message)}finally{lock.current=false;B(false)}}}>{busy?"保存中…":"确认配置"}</button></footer>
 </div></dialog>
}
