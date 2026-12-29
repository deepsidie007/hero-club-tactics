// Pure GPU mesh helpers. Source pixels and geometry stay identical to the SVG renderer.
export type Rect={x:number;y:number;w:number;h:number};
export type Matrix={a:number;b:number;c:number;d:number;e:number;f:number};
export type Size={w:number;h:number};
export type MeshKind="hex"|"quad";
const quad=[[0,0],[1,0],[1,1],[0,1]] as const;
const hex=[[0,14/64],[.5,0],[1,14/64],[1,50/64],[.5,1],[0,50/64]] as const;
// Vertex layout: screen x/y, texture u/v, opacity. UVs are inset by half a texel to avoid atlas bleed.
export function meshVertices(frame:Rect,atlas:Size,transform:Matrix,origin:{x:number;y:number},kind:MeshKind,opacity=1){
 const points=kind==="hex"?hex:quad;
 const out:number[]=[];
 const vertex=(p:readonly number[])=>{
  const x=frame.x+p[0]*frame.w,y=frame.y+p[1]*frame.h;
  out.push(transform.a*x+transform.c*y+transform.e-origin.x,transform.b*x+transform.d*y+transform.f-origin.y,
   (frame.x+.5+p[0]*(frame.w-1))/atlas.w,(frame.y+.5+p[1]*(frame.h-1))/atlas.h,opacity);
 };
 for(let i=1;i<points.length-1;i++){vertex(points[0]);vertex(points[i]);vertex(points[i+1]);}
 return out;
}
export function backingSize(w:number,h:number,dpr:number,limit:number){
 const scale=Math.min(2,Math.max(1,dpr),limit/Math.max(1,w,h));
 return {w:Math.max(1,Math.round(w*scale)),h:Math.max(1,Math.round(h*scale))};
}

// Preserve painter's order, including non-adjacent batches using the same texture.
export function packBatches(batches:readonly {url:string;vertices:number[]}[]){
 const data=new Float32Array(batches.reduce((n,b)=>n+b.vertices.length,0));
 let offset=0;const draws=batches.map(b=>{const first=offset/5;data.set(b.vertices,offset);offset+=b.vertices.length;return {url:b.url,first,count:b.vertices.length/5}});
 return {data,draws};
}
