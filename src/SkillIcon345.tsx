import React from "react";
export type SkillIconKind="hero"|"base"|"points"|"passive";
export const skillIconImage="/art/v345/skills.png";
export function skillIconIndex(id:number,kind:SkillIconKind="hero"){return kind==="base"?13:kind==="points"?14:kind==="passive"?15:Number.isInteger(id)&&id>=0&&id<=12?id:15}
export function SkillIcon({id,kind="hero"}:{id:number;kind?:SkillIconKind}){
 const n=skillIconIndex(id,kind);return <span aria-hidden="true" className="skill-icon345" data-skill-icon={n} style={{backgroundImage:"url("+skillIconImage+")",backgroundPosition:(n%4)*100/3+"% "+Math.floor(n/4)*100/3+"%"}}/>
}
