import React from "react";
// Vector overlays are separate from the image atlas, so SVG and GPU share the same visual state.
// No interaction or gameplay coordinates are changed.
export function FeatureGlow346({kind}:{kind:"portal"|"spring"|"altar"}){
 const color=kind==="portal"?"#a3fff7":kind==="spring"?"#aaffbf":"#ffe49b";
 return <g aria-hidden="true" pointerEvents="none" data-feature-glow346={kind} className={"feature-glow346 feature-"+kind+"346"}>
  {kind==="spring"?<><ellipse cx="0" cy="6" rx="15" ry="7" fill="none" stroke={color} strokeWidth="1.4" className="feature-ripple346"/><ellipse cx="0" cy="6" rx="15" ry="7" fill="none" stroke={color} strokeWidth="1.4" className="feature-ripple346" style={{animationDelay:"1s"}}/></>:<>{[-11,0,11].map((x,i)=><rect key={x} x={x} y={i===1?-15:-8} width={i===1?3:2} height={i===1?3:2} fill={color} className="feature-mote346" style={{animationDelay:(i*.62)+"s"}}/>)}</>}
 </g>
}
