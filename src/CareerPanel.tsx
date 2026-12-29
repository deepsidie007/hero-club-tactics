import {ExperienceBar} from "./Experience352";
import React from 'react';
import {roster} from './hex';
import {ClubIcon,Crest} from './ClubVisual';
import {heroImage} from './BattleEffects';
const name=(id:number)=>roster[id]?.name??'英雄 '+id;
const outcome={win:'胜',draw:'平',loss:'负'};
export function HeroCareer({hero,data,close}:{hero:number;data:any;close:()=>void}){
 const h=data.career?.heroes?.[hero],club=(i:number)=>data.clubs[i]?.name??'俱乐部 '+(i+1);
 return <div className="growth-backdrop"><section className="growth-modal career-modal" role="dialog" aria-modal="true"><header><img src={heroImage(hero)} alt=""/><div><h2>{name(hero)} · 生涯履历</h2><small>{h?club(h.owner):'暂无记录'}</small></div><button onClick={close}>关闭</button></header><CareerContent hero={hero} data={data}/></section></div>;
}
export function CareerContent({hero,data}:{hero:number;data:any}){
 const h=data?.career?.heroes?.[hero],club=(i:number)=>data?.clubs?.[i]?.name??'俱乐部 '+(i+1);
 if(!h)return <p>暂无可展示的已结算生涯履历。</p>;
 return <>{h&&<><div className="career-numbers"><div><strong>{h.stats.matches}</strong><small>{data.formal?"正式出场":"测试出场"}</small></div><div><strong>{h.stats.wins}</strong><small>胜场</small></div><div><strong>{h.stats.draws}</strong><small>平场</small></div><div><strong>{h.stats.losses}</strong><small>负场</small></div></div><p>当前俱乐部保护期：{Math.min(3,h.protection)}/3 · 加赛出场 {h.stats.extra}（不计保护期）</p>{h.growth&&<><h3>成长履历</h3><ExperienceBar progress={h.growth}/>{h.experience?.upgrades?.length?h.experience.upgrades.slice().reverse().map((x:any,i:number)=><p key={i}>{new Date(x.at).toLocaleDateString("zh-CN")} · {club(x.club)} · Lv.{x.from} → Lv.{x.to} · {x.upgradeCost} G升级费用 · {x.xp} XP</p>):<p>暂无新版本升级记录。</p>}</>}<h3>历任俱乐部</h3>{h.clubs.map((x:any,i:number)=><p key={i}>{club(i)}：{x.matches} 场 · {x.wins} 胜 {x.draws} 平 {x.losses} 负</p>)}<h3>签约与转会履历</h3>{h.history.map((x:any,i:number)=><p key={i}>{new Date(x.at).toLocaleDateString('zh-CN')} · {club(x.side)} · {i===0?'选秀 '+x.price+' G':x.exchangeHero!==undefined?'互换 '+name(x.exchangeHero)+' · '+(x.cash?club(x.cashPayer)+' 补差 '+x.cash+' G':'无补差'):'永久转会 '+x.price+' G'}</p>)}<h3>赛事记录</h3>{h.matches.length?h.matches.slice().reverse().map((m:any)=><p key={m.season+':'+m.fixture}>第{m.season}季 · 第{m.fixture}场 · {m.format}V{m.format} · {club(m.club)} · {outcome[m.result as keyof typeof outcome]}{m.extra?'（加赛）':''}{m.xp!==undefined?' · +'+m.xp+' XP':''}</p>):<p>尚无已结算出场记录。</p>}</>}</>;

}
export function ClubHonors({data}:{data:any}){return <article className="club-honors"><h2><ClubIcon kind="trophy"/>俱乐部历史荣誉</h2><div className="career-clubs">{data.career?.clubs.map((c:any)=><section key={c.side}><h3><Crest slot={c.side+1} identity={data.clubs[c.side]?.identity}/>{data.clubs[c.side]?.name??'俱乐部'}</h3><div className="career-numbers"><div><strong>{c.champions}</strong><small>冠军</small></div><div><strong>{c.runnersUp}</strong><small>亚军</small></div><div><strong>{c.shared}</strong><small>并列冠军</small></div></div><p>{c.seasons} 个已归档赛季 · {c.stats.matches} 场{data.formal?"正式":"测试"}赛事 · {c.stats.wins}胜 {c.stats.draws}平 {c.stats.losses}负</p><p>1V1 {c.stats.formats[1]} 场 · 3V3 {c.stats.formats[3]} 场 · 5V5 {c.stats.formats[5]} 场</p>{c.honors.slice().reverse().map((h:any)=><p key={h.season}>第{h.season}季 · {h.honor==='champion'?'冠军':h.honor==='runnerUp'?'亚军':'并列冠军'} · {h.points} 积分</p>)}</section>)}</div></article>}
