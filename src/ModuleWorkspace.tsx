import React,{useLayoutEffect,useRef} from "react";
/** Fixed surrounding chrome is supplied by the module; only the content region scrolls. */
export function Workspace({view,children,className=""}:{view?:string;children:React.ReactNode;className?:string}){
 const ref=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{if(ref.current)ref.current.scrollTop=0},[view]);
 return <div ref={ref} className={"module-workspace337 "+className} role="region" aria-label="模块内容" tabIndex={0}>{children}</div>
}
export function WorkspaceTabs({items,active,select,label}:{items:readonly string[];active:string;select:(value:string)=>void;label:string}){
 return <nav className="module-tabs337" aria-label={label}>{items.map(item=><button key={item} type="button" aria-pressed={active===item} onClick={()=>select(item)}>{item}</button>)}</nav>
}
