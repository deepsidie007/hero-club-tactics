import {GpuGlowRenderer} from "./GpuGlowRenderer335";
import {ambientGlows,eventGlows,type Glow} from "./gpuEffects335";
import {allCenters as centers} from "./battleMapMath";
import {eventKey,type BattleEvent} from "./battleEvents";
import React,{useEffect,useRef} from "react";
import {backingSize,meshVertices,packBatches} from "./webgl334";
import "./webgl334.css";
export type GlowState={event?:BattleEvent;impacted:boolean;speed:number;ambient:boolean;reduced:boolean;compact:boolean;tiles:{x:number;y:number;terrain:string}[]};
export type RendererStatus="webgl"|"svg"|"loading";
type Batch={url:string;vertices:number[]};
type Texture={image:HTMLImageElement;texture:WebGLTexture|null;failed:boolean};
const vert="attribute vec2 a_position;attribute vec2 a_uv;attribute float a_alpha;uniform vec2 u_size;varying vec2 v_uv;varying float v_alpha;void main(){gl_Position=vec4(a_position/u_size*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);v_uv=a_uv;v_alpha=a_alpha;}";
const frag="precision mediump float;uniform sampler2D u_atlas;varying vec2 v_uv;varying float v_alpha;void main(){gl_FragColor=texture2D(u_atlas,v_uv)*v_alpha;}";
function program(gl:WebGLRenderingContext){
 const p=gl.createProgram();if(!p)throw Error("WebGL program");
 for(const [type,source] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]] as const){
  const s=gl.createShader(type);if(!s)throw Error("WebGL shader");gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);gl.deleteProgram(p);throw Error("WebGL shader compilation")}
  gl.attachShader(p,s);gl.deleteShader(s);
 }
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);throw Error("WebGL link")}
 return p;
}
function push(batch:Batch[],url:string,vertices:number[]){
 if(batch.at(-1)?.url===url)batch.at(-1)!.vertices.push(...vertices);
 else batch.push({url,vertices});
}
function markerOpacity(el:SVGSVGElement,root:SVGSVGElement){
 let a=1;for(let node:Element|null=el;node&&node!==root;node=node.parentElement){
  const v=Number(getComputedStyle(node).opacity);if(Number.isFinite(v))a*=v;
 }return a;
}
// DOM markers retain pointer hit regions, CSS motion and accessibility. Only PNG pixels
// migrate to two shared GPU canvases; vector labels, paths, effects and rules remain on the overlay.
export default function WebGLBattleLayer({svg,enabled,onStatus,layer,fx}:{svg:React.RefObject<SVGSVGElement>;enabled:boolean;onStatus:(s:RendererStatus)=>void;layer:"ground"|"units";fx?:GlowState}){
 const canvas=useRef<HTMLCanvasElement>(null),status=useRef(onStatus);status.current=onStatus;const fxRef=useRef(fx);fxRef.current=fx;
 useEffect(()=>{
  const el=canvas.current,root=svg.current;if(!el||!root||!enabled){status.current("svg");return;}
  let gl:WebGLRenderingContext|null=null,p:WebGLProgram|null=null,buffer:WebGLBuffer|null=null,terrainBuffer:WebGLBuffer|null=null,raf=0,stopped=false,active=false,last=-Infinity;
  let glow:GpuGlowRenderer|null=null,fxKey="",fxStart=0;
  let maxSize=4096,terrainKey="",terrain:ReturnType<typeof packBatches>["draws"]=[],textures=new Map<string,Texture>(),shaderLoc:{pos:number;uv:number;alpha:number;size:WebGLUniformLocation|null}|null=null;
  const publish=(s:RendererStatus)=>{active=s==="webgl";status.current(s)};
  const cleanup=()=>{if(gl){glow?.dispose();glow=null;for(const t of textures.values())if(t.texture)gl.deleteTexture(t.texture);if(buffer)gl.deleteBuffer(buffer);if(terrainBuffer)gl.deleteBuffer(terrainBuffer);if(p)gl.deleteProgram(p)}textures.clear();p=null;buffer=null;terrainBuffer=null;terrainKey="";terrain=[]};
  const texture=(url:string)=>{
   let entry=textures.get(url);if(entry)return entry;
   const img=new Image();entry={image:img,texture:null,failed:false};textures.set(url,entry);
   img.onerror=()=>{if(entry)entry.failed=true};img.src=url;return entry;
  };
  const upload=(entry:Texture)=>{
   if(entry.texture)return true;if(entry.failed)throw Error("atlas load failed");
   if(!entry.image.complete||!entry.image.naturalWidth)return false;
   const tex=gl!.createTexture();if(!tex)throw Error("WebGL texture");gl!.bindTexture(gl!.TEXTURE_2D,tex);
   gl!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
   gl!.texImage2D(gl!.TEXTURE_2D,0,gl!.RGBA,gl!.RGBA,gl!.UNSIGNED_BYTE,entry.image);
   gl!.texParameteri(gl!.TEXTURE_2D,gl!.TEXTURE_MIN_FILTER,gl!.NEAREST);gl!.texParameteri(gl!.TEXTURE_2D,gl!.TEXTURE_MAG_FILTER,gl!.NEAREST);
   gl!.texParameteri(gl!.TEXTURE_2D,gl!.TEXTURE_WRAP_S,gl!.CLAMP_TO_EDGE);gl!.texParameteri(gl!.TEXTURE_2D,gl!.TEXTURE_WRAP_T,gl!.CLAMP_TO_EDGE);entry.texture=tex;return true;
  };
  const collect=(nodes:NodeListOf<SVGSVGElement>,rect:DOMRect,kind:"hex"|"quad")=>{
   const batches:Batch[]=[];let ready=true;
   for(const node of nodes){
    const href=node.querySelector("image")?.getAttribute("href");const matrix=node.getScreenCTM();
    if(!href||!matrix)continue;
    const entry=texture(href);if(!upload(entry)){ready=false;continue;}
    const v=node.viewBox.baseVal;const img=entry.image;
    push(batches,href,meshVertices({x:v.x,y:v.y,w:v.width,h:v.height},{w:img.naturalWidth,h:img.naturalHeight},matrix,{x:rect.left,y:rect.top},kind,kind==="hex"?1:markerOpacity(node,root)));
   }
   return {batches,ready};
  };
  const tick=(now:number)=>{
   if(stopped||!gl||!shaderLoc||gl.isContextLost())return;
   raf=requestAnimationFrame(tick);if(now-last<30)return;last=now;
   try{
    const rect=root.getBoundingClientRect();if(!rect.width||!rect.height)return;
    const dims=backingSize(rect.width,rect.height,devicePixelRatio||1,maxSize);
    if(el.width!==dims.w||el.height!==dims.h){el.width=dims.w;el.height=dims.h;terrainKey=""}
    let terrainReady=true;
    if(layer==="ground"){
     const vb=root.getAttribute("viewBox"),theme=root.closest("[data-environment-theme]")?.getAttribute("data-environment-theme");
     const key=[vb,theme,root.closest("[data-map-id]")?.getAttribute("data-map-id"),rect.width,rect.height,root.querySelectorAll("[data-terrain-art]").length].join("|");
     if(key!==terrainKey){
      const t=collect(root.querySelectorAll<SVGSVGElement>("svg[data-terrain-art]"),rect,"hex");terrainReady=t.ready;
      if(t.ready){const packed=packBatches(t.batches);gl.bindBuffer(gl.ARRAY_BUFFER,terrainBuffer);gl.bufferData(gl.ARRAY_BUFFER,packed.data,gl.STATIC_DRAW);terrain=packed.draws;terrainKey=key;el.dataset.terrainUploads=String(Number(el.dataset.terrainUploads??0)+1);}
     }
    }
    const objects=layer==="ground"?collect(root.querySelectorAll<SVGSVGElement>("svg[data-object-art]"),rect,"quad"):{batches:[],ready:true};
    const heroes=layer==="units"?collect(root.querySelectorAll<SVGSVGElement>("svg[data-sprite-pose]"),rect,"quad"):{batches:[],ready:true};
    if(!terrainReady||!objects.ready||!heroes.ready){if(active)publish("loading");return;}
    gl.viewport(0,0,el.width,el.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(p);
    gl.uniform2f(shaderLoc.size,rect.width,rect.height);
    const gpu=gl,loc=shaderLoc;
    const draw=(buf:WebGLBuffer|null,draws:typeof terrain)=>{
     gpu.bindBuffer(gpu.ARRAY_BUFFER,buf);
     for(const i of [loc.pos,loc.uv,loc.alpha])gpu.enableVertexAttribArray(i);
     gpu.vertexAttribPointer(loc.pos,2,gpu.FLOAT,false,20,0);gpu.vertexAttribPointer(loc.uv,2,gpu.FLOAT,false,20,8);gpu.vertexAttribPointer(loc.alpha,1,gpu.FLOAT,false,20,16);
     for(const b of draws){gpu.bindTexture(gpu.TEXTURE_2D,textures.get(b.url)!.texture);gpu.drawArrays(gpu.TRIANGLES,b.first,b.count);}
    };
    if(terrain.length)draw(terrainBuffer,terrain);
    const dynamic=packBatches([...objects.batches,...heroes.batches]);
    if(dynamic.draws.length){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,dynamic.data,gl.DYNAMIC_DRAW);draw(buffer,dynamic.draws);el.dataset.dynamicUploads=String(Number(el.dataset.dynamicUploads??0)+1);}
    const batches=[...terrain,...dynamic.draws];
    const f=fxRef.current,mat=root.getScreenCTM();let points:Glow[]=[];
    if(f&&mat&&glow){
     if(layer==="ground"){
      if(f.ambient&&!f.reduced&&f.speed>0)points.push(...ambientGlows(f.tiles,now,f.compact));
      for(const node of root.querySelectorAll<SVGSVGElement>(".map-hero svg[data-sprite-pose]")){
       const m=node.getScreenCTM(),v=node.viewBox.baseVal;if(!m)continue;
       const screen=new DOMPoint(v.x+v.width/2,v.y+v.height*.925).matrixTransform(m);
       const world=screen.matrixTransform(mat.inverse());points.push({x:world.x+3,y:world.y+3,size:55,color:[.075,.09,.08],alpha:.52,kind:2});
      }
     }else if(f.event&&f.speed>0&&!f.reduced){
      const e=f.event,k=eventKey(e)+":"+f.impacted;if(k!==fxKey){fxKey=k;fxStart=now}
      points=eventGlows(e,e.from===undefined?undefined:centers[e.from],e.to===undefined?(e.from===undefined?undefined:centers[e.from]):centers[e.to],(now-fxStart)*f.speed,f.impacted,f.compact);
     }else fxKey="";
     const screenPoints=points.map(p=>({...p,x:mat.a*p.x+mat.c*p.y+mat.e-rect.left,y:mat.b*p.x+mat.d*p.y+mat.f-rect.top,size:p.size*Math.hypot(mat.a,mat.b)}));
     glow.draw(screenPoints,rect.width,rect.height,el.width/rect.width);
    }
    el.dataset.glowPoints=String(points.length);
    el.dataset.drawCalls=String(batches.length);el.dataset.vertices=String(batches.reduce((n,b)=>n+b.count,0));el.dataset.frames=String(Number(el.dataset.frames??0)+1);
    if(!active)publish("webgl");
   }catch{cancelAnimationFrame(raf);publish("svg");cleanup();}
  };
  const start=()=>{
   try{
    gl=el.getContext("webgl",{alpha:true,antialias:false,premultipliedAlpha:true,depth:false,stencil:false,preserveDrawingBuffer:false});
    if(!gl){publish("svg");return}
    maxSize=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);p=program(gl);buffer=gl.createBuffer();terrainBuffer=gl.createBuffer();glow=new GpuGlowRenderer(gl);if(!buffer||!terrainBuffer)throw Error("GPU buffer");
    shaderLoc={pos:gl.getAttribLocation(p,"a_position"),uv:gl.getAttribLocation(p,"a_uv"),alpha:gl.getAttribLocation(p,"a_alpha"),size:gl.getUniformLocation(p,"u_size")};
    gl.useProgram(p);for(const i of [shaderLoc.pos,shaderLoc.uv,shaderLoc.alpha])gl.enableVertexAttribArray(i);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    publish("loading");last=-Infinity;raf=requestAnimationFrame(tick);
   }catch{publish("svg");cleanup();}
  };
  const lost=(e:Event)=>{e.preventDefault();cancelAnimationFrame(raf);publish("svg");cleanup()};
  const restored=()=>{if(!stopped)start()};
  el.addEventListener("webglcontextlost",lost);el.addEventListener("webglcontextrestored",restored);start();
  return()=>{stopped=true;cancelAnimationFrame(raf);el.removeEventListener("webglcontextlost",lost);el.removeEventListener("webglcontextrestored",restored);cleanup()};
 },[enabled,svg,layer]);
 return <canvas className="battle-webgl334" ref={canvas} aria-hidden="true" data-webgl-layer={layer} />;
}
