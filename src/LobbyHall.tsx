import React,{useEffect,useRef} from "react";
import {hallActors,hallPatrols,hallRect} from "./hall338";
const bg="/art/v347/guild-hall.webp";
const oldBg="/art/v338/guild-hall.webp";
const fallback="/art/v330/club-hall.png";
function loaded(src:string){return new Promise<HTMLImageElement>((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error(src));i.src=src})}
export default function LobbyHall(){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const cv=ref.current;if(!cv)return;
  const ctx=cv.getContext("2d",{alpha:false});if(!ctx)return;
  const media=window.matchMedia("(prefers-reduced-motion: reduce)");
  let disposed=false,frame=0,scene:HTMLImageElement|null=null,atlases:HTMLImageElement[]=[],elapsed=0,last=0,lastPaint=-1000,lastStats=-1000,drawCount=0;
  function paint(now:number,force=false){
   if(!scene||disposed)return;
   const box=cv!.getBoundingClientRect();
   if(!box.width||!box.height)return;
   const dpr=Math.min(2,devicePixelRatio||1),w=Math.max(1,Math.round(box.width*dpr)),h=Math.max(1,Math.round(box.height*dpr));
   if(cv!.width!==w||cv!.height!==h){cv!.width=w;cv!.height=h;force=true}
   if(!force&&now-lastPaint<1000/30)return;
   lastPaint=now;const c=ctx!;c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=false;
   c.fillStyle="#17291f";c.fillRect(0,0,w,h);
   const r=hallRect(w,h,scene.naturalWidth/scene.naturalHeight);
   c.drawImage(scene,r.x,r.y,r.width,r.height);
   // Subtle warm atmospheric illumination, no game-state effects.
   const glow=c.createRadialGradient(w*.5,Math.max(0,r.y+r.height*.57),0,w*.5,Math.max(0,r.y+r.height*.57),w*.52);
   glow.addColorStop(0,"rgba(255,202,119,"+(media.matches ? .025 : .025+.008*Math.sin(elapsed/590)) +")");glow.addColorStop(1,"rgba(255,202,119,0)");
   c.fillStyle=glow;c.fillRect(0,0,w,h);
   // Match the new painting’s two wall sconces and two table candles.
   for(const [i,[fx,fy,scale]] of [[.24,.16,.08],[.809,.16,.08],[.407,.409,.045],[.613,.409,.045]].entries()){
    const gx=r.x+r.width*fx,gy=r.y+r.height*fy,rad=r.width*scale;
    if(gy+rad<0||gy-rad>h)continue;
    const light=c.createRadialGradient(gx,gy,0,gx,gy,rad);
    const intensity=media.matches ? .075 : .075+.025*Math.sin(elapsed/135+i)+.009*Math.sin(elapsed/67+i*3);
    light.addColorStop(0,"rgba(255,180,83,"+intensity+")");light.addColorStop(1,"rgba(255,180,83,0)");
    c.fillStyle=light;c.fillRect(gx-rad,gy-rad,rad*2,rad*2);
   }

   const actors=hallActors(elapsed,media.matches).map((a,i)=>({...a,i})).sort((a,b)=>a.y-b.y);
   const size=Math.max(20,Math.round(r.width*.12/2)*2);
   for(const a of actors){
    const x=Math.round(r.x+a.x*r.width),y=Math.round(r.y+a.y*r.height);
    c.fillStyle="rgba(13,21,17,.44)";c.beginPath();c.ellipse(x,y-1,size*.31,size*.092,0,0,Math.PI*2);c.fill();
    const image=atlases[a.i];
    if(image)c.drawImage(image,a.frame*40,a.direction*40,40,40,Math.round(x-size/2),Math.round(y-size*37/40),size,size);
   }
   // Tiny warm dust motes animate only in the ambient background.
   if(!media.matches&&h>100){for(let i=0;i<9;i++){
    const x=w*(.09+((i*37)%83)/100)+Math.sin(elapsed/2200+i)*w*.006,
    y=r.y+r.height*(.18+((i*17)%44)/100)-((elapsed/70+i*11)%20)*h*.0007;
    c.fillStyle="rgba(245,213,144,"+(.14+.12*(1+Math.sin(elapsed/900+i)))+")";
    c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.floor(w/500)),Math.max(1,Math.floor(w/500)));
   }}
   cv!.dataset.ready="true";
   if(force||now-lastStats>=180){lastStats=now;cv!.dataset.actors=JSON.stringify(actors.map(a=>({key:a.key,x:a.x,y:a.y,pose:a.pose,direction:a.direction,frame:a.frame})));cv!.dataset.drawCount=String(++drawCount)}
  }
  function tick(now:number){frame=0;if(disposed||document.hidden)return;
   if(media.matches){paint(now,true);last=0;return;}
   if(last)elapsed+=Math.min(100,Math.max(0,now-last));last=now;
   if(cv!.clientWidth&&cv!.clientHeight)paint(now);
   frame=requestAnimationFrame(tick);
  }
  function stop(){if(frame)cancelAnimationFrame(frame);frame=0;last=0}
  function start(){stop();if(disposed||!scene||document.hidden||!cv!.clientWidth||!cv!.clientHeight)return;paint(performance.now(),true);if(!media.matches)frame=requestAnimationFrame(tick)}
  const resize=new ResizeObserver(start);resize.observe(cv);
  document.addEventListener("visibilitychange",start);media.addEventListener("change",start);
  Promise.all([loaded(bg).catch(()=>loaded(oldBg)),...hallPatrols.map(p=>loaded("/art/v327/atlas/"+p.key+".png"))]).then(([background,...sprites])=>{if(disposed)return;scene=background;atlases=sprites;start()}).catch(()=>{/* static image fallback remains visible */});
  return()=>{disposed=true;stop();resize.disconnect();document.removeEventListener("visibilitychange",start);media.removeEventListener("change",start)}
 },[]);
 return <div className="club-hall-illustration hall338"><img src={bg} onError={e=>{const img=e.currentTarget;if(img.getAttribute("src")===bg)img.src=oldBg;else if(img.getAttribute("src")===oldBg)img.src=fallback}} alt="" aria-hidden="true"/><canvas ref={ref} role="img" aria-label="像素风动态俱乐部大厅，四名英雄待机呼吸和来回巡游"/></div>
}
