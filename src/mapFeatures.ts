import {map} from "./catalog.js";
export type MapId="classic"|"river"|"ruins"|"grove"|"frontier";
export type FeatureKind="wall"|"portal"|"trap"|"spring";
export type Feature={kind:FeatureKind;pos:number;hp?:number;link?:number;readyRound?:number;owner?:number;turns?:number;maxHP?:number};
type Tile=typeof map.tiles[number];
// Stable IDs: the original 127 tiles stay unchanged; the two outer rings append 90 tiles.
const extra:Tile[]=[];
for(let q=-8;q<=8;q++)for(let r=-8;r<=8;r++){
 const d=Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));
 if(d<=6||d>8)continue;
 const v=(Math.abs(q*13+r*7)+Math.abs(q-r)*3)%11;
 const terrain=v<2?"森林":v<4?"草丛":v===4?"山地":"平原";
 extra.push({q,r,terrain,ap:terrain==="山地"?2:1,zone:false,spawn:null});
}
export const extendedTiles:Tile[]=[...map.tiles,...extra];
const pos=(q:number,r:number)=>extendedTiles.findIndex(t=>t.q===q&&t.r===r);
function pair(q:number,r:number){return [pos(q,r),pos(-q,-r)]}
function mirrored(q:number,r:number,kind:FeatureKind):Feature[]{
 const [a,b]=pair(q,r);
 return [a,b].map((k,i)=>({kind,pos:k,...(kind==="wall"?{hp:24}:kind==="portal"?{link:i===0?b:a}:kind==="spring"?{readyRound:1}:{})}));
}
function overlay(changes:[number,number,string,number][]):Tile[]{
 const tiles=map.tiles.map(t=>({...t}));
 for(const [q,r,terrain,ap] of changes)for(const k of pair(q,r)){
  if(k<0||tiles[k].zone||tiles[k].spawn)throw Error("invalid map overlay");
  tiles[k]={...tiles[k],terrain,ap};
 }
 return tiles;
}
const frontierTiles=extendedTiles.map(t=>({...t}));
for(const [q,r,terrain] of [[-6,0,"平原"],[-7,2,"平原"],[-6,5,"平原"],[-3,-4,"平原"],[-4,1,"平原"],[-5,3,"草丛"],[-4,4,"平原"]] as const)
 for(const k of pair(q,r))Object.assign(frontierTiles[k],{terrain,ap:1});
const frontierFeatures=[...mirrored(-1,-2,"wall"),...mirrored(-3,2,"portal"),...mirrored(-1,2,"trap"),...mirrored(0,-3,"spring"),...mirrored(-7,2,"portal"),...mirrored(-6,5,"spring"),...mirrored(-3,-4,"trap"),...mirrored(-4,4,"wall")];
export const MAPS={
 classic:{id:"classic",name:"双河平原（旧版）",description:"原对局规则，保留旧存档",tiles:map.tiles,features:[] as Feature[]},
 river:{id:"river",name:"双河平原",description:"跨河桥梁、侧翼传送与祭坛争夺",tiles:overlay([[-1,-3,"草丛",1],[-3,-3,"草丛",1]]),features:[...mirrored(-1,-2,"wall"),...mirrored(-3,2,"portal"),...mirrored(-1,2,"trap"),...mirrored(0,-3,"spring")]},
 ruins:{id:"ruins",name:"断垣遗迹",description:"石墙阻断射线，高地与狭窄通道",tiles:overlay([[-2,-1,"山地",2],[-2,1,"平原",1],[-1,-3,"山地",2],[-3,-3,"山地",2],[-1,3,"草丛",1]]),features:[...mirrored(-1,-2,"wall"),...mirrored(-2,3,"wall"),...mirrored(-3,-1,"portal"),...mirrored(0,-2,"trap"),...mirrored(-3,2,"spring")]},
 grove:{id:"grove",name:"幽林祭坛",description:"密林伏击、陷阱与外围治疗路线",tiles:overlay([[-2,-1,"草丛",1],[-2,1,"草丛",1],[-1,-3,"草丛",1],[-1,3,"草丛",1],[-3,-1,"草丛",1],[-3,3,"森林",1],[-3,2,"平原",1]]),features:[...mirrored(-2,-3,"wall"),...mirrored(-3,2,"portal"),...mirrored(-1,2,"trap"),...mirrored(0,-2,"trap"),...mirrored(0,-4,"spring")]},
 frontier:{id:"frontier",name:"苍原边境 · 大型竞技场",description:"217 格 · 双层外围、侧翼伏击与跨图传送",tiles:frontierTiles,features:frontierFeatures},
} satisfies Record<MapId,{id:string;name:string;description:string;tiles:Tile[];features:Feature[]}>;
export const mapChoices = ["river","ruins","grove","frontier"] as const;
export const DEFAULT_MAP:MapId="river";
export const isMapId=(id:unknown):id is MapId=>typeof id==="string"&&Object.hasOwn(MAPS,id);
export const mapDef=(id:MapId|undefined)=>MAPS[id??"classic"]??MAPS.classic;
export function newFeatures(id:MapId):Feature[]{return mapDef(id).features.map(f=>({...f}))}
export const featureInfo={
 wall:{name:"石墙",description:"24 HP · 阻碍移动、位移与直射；普通攻击拆除后可通行"},
 portal:{name:"传送阵",description:"站在阵上消耗 2 AP 传至配对阵，每次行动最多使用一次"},
 trap:{name:"尖刺陷阱",description:"进入时造成 8 点固定伤害；可反复触发，强制位移也会触发"},
 spring:{name:"治疗圣泉",description:"站在泉上消耗 2 AP 恢复最多 12 HP；2 轮共享冷却"},
};
export const getFeature=(s:{objects?:Feature[]},k:number)=>s.objects?.find(f=>f.pos===k);
export const wallAt=(s:{objects?:Feature[]},k:number)=>getFeature(s,k)?.kind==="wall"&&(getFeature(s,k)?.hp??0)>0;
export const conceal=(terrain:string)=>terrain==="森林"||terrain==="草丛";
export const terrainDefense=(terrain:string)=>terrain==="山地"?5:terrain==="森林"?3:terrain==="草丛"?2:0;
export const heightMultiplier=(id:MapId|undefined,from:string,to:string)=>id&&id!=="classic"&&from==="山地"&&to!=="山地"?1.1:1;
