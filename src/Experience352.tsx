import React from 'react';
import {experienceProgress,XP_THRESHOLDS,XP_PER_MATCH} from './experience352';
import {growthCosts} from './growth';
import {roster} from './hex';
import {heroImage} from './BattleEffects';
export function ExperienceBar({progress:p,compact=false}:{progress:ReturnType<typeof experienceProgress>;compact?:boolean}){
 return <div className={'xp-card352'+(compact?' compact352':'')}><div className="xp-label352"><strong>{p.nextXP===null?'Lv.8 · 已满级':p.maxLevel>p.level?'经验达标 · 可升级':'英雄经验'}</strong><span>{p.nextXP===null?p.total+' XP':p.total+' / '+p.nextXP+' XP'}</span></div><progress aria-label="英雄经验进度" value={p.progress} max={100}/>{!compact&&<><p>{p.nextXP===null?'已解锁全部等级，后续出场仍记录经验。':p.missing?'距 Lv.'+(p.level+1)+' 还需 '+p.missing+' XP（约 '+Math.ceil(p.missing/XP_PER_MATCH)+' 场出场）':'可升至 Lv.'+p.maxLevel+'，仍需经营金币。'}</p><small>正式比赛获得 {p.earned} XP{p.legacy?' · 旧等级经验补足 '+p.legacy+' XP':''}</small></>}</div>
}
export function ExperienceRules({level,total}:{level:number;total:number}){
 return <div className="xp-rules352"><h3>等级与经验门槛</h3><div className="xp-grid352">{XP_THRESHOLDS.map((n,i)=><div key={i} data-state={i+1<=level?'owned':total>=n?'ready':'locked'}><b>Lv.{i+1}</b><span>{n} XP</span><small>{growthCosts[i]} G 基础累计</small></div>)}</div><small>每场常规正式比赛实际出场 +{XP_PER_MATCH} XP；胜平负相同。练习、测试、未出场替补、狼伙伴及加赛不计经验。</small></div>
}
export function FacilityXP({growth,open}:{growth?:({id:number}&ReturnType<typeof experienceProgress>)[];open:()=>void}){
 if(!growth)return null;
 return <div className="faculty-xp352"><h2>永久英雄成长档案</h2>{growth.length?growth.map(h=><div className="faculty-row352" key={h.id}><img src={heroImage(h.id)} alt=""/><div><b>{roster[h.id]?.name} · Lv.{h.level}</b><ExperienceBar progress={h} compact/></div></div>):<p>永久英雄签约后显示经验进度。</p>}<p>经验倍率及等级门槛不变；永久训练场减免升级费，战术研究院减免属性及路线重置费。</p><button onClick={open}>前往英雄成长</button></div>
}
