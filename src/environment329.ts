// Pure visual map theming; never change terrain categories, costs or tile IDs.
import type {MapId} from "./mapFeatures.js";
export type EnvironmentTheme="river"|"ruins"|"grove"|"frontier";
export const environmentTheme=(id?:MapId):EnvironmentTheme=>id==="ruins"?"ruins":id==="grove"||id==="duelGrove"||id==="arena5Grove"?"grove":id==="frontier"||id==="arena5"?"frontier":"river";
export const terrainSheet=(theme:EnvironmentTheme)=>"/art/v345/"+theme+".png";
export const objectSheet="/art/v329/objects.png";
export const tileVariant=(q:number,r:number)=>((Math.imul(q,31)^Math.imul(r,17)^Math.imul(q+r,7))>>>0)%6;
export const wallArt=(hp:number,max=24)=>hp<=0?"rubble":hp/max<=1/3?"wallCritical":hp/max<=2/3?"wallDamaged":"wall";
export const hexVertices=[[-32,-18],[0,-32],[32,-18],[32,18],[0,32],[-32,18]] as const;
const offsets=[[0,-1],[1,-1],[1,0],[0,1],[-1,1],[-1,0]] as const;
type RenderTile={q:number;r:number;terrain:string};
export function shoreEdges<T extends RenderTile>(t:T,lookup:Map<string,T>){
 if(t.terrain!=="深水")return [];
 return offsets.flatMap(([dq,dr],i)=>{const n=lookup.get((t.q+dq)+","+(t.r+dr));return n&&n.terrain!=="深水"&&n.terrain!=="桥梁"?[i]:[]});
}
export function edgePath(i:number,inset=.92){const a=hexVertices[i],b=hexVertices[(i+1)%6];return `M${a[0]*inset} ${a[1]*inset}L${b[0]*inset} ${b[1]*inset}`}
