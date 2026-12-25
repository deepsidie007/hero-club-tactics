import React from "react";
import {gearArt} from "./equipmentArt346";
export function EquipmentIcon({name,slot,className=""}:{name?:string;slot?:string;className?:string}){
 const a=gearArt(name,slot);return <span aria-hidden="true" className={"equipment-icon346 "+className} data-gear-art={a.index} style={{backgroundImage:"url("+a.src+")",backgroundPosition:a.x+"% "+a.y+"%"}}/>
}
