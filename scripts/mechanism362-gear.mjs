// Design contracts only. Not imported by the game or used to change save data.
// The caller must implement and approve the underlying ice/resource/rescue/control mechanics.
export function iceSlide({enteredIce,legalNext,voluntary,hasBoot,usedRound,round}){
 if(!enteredIce||!legalNext||!voluntary)return {slide:false,usedRound};
 if(hasBoot&&usedRound!==round)return {slide:false,usedRound:round};
 return {slide:true,usedRound};
}
export function energyRestore({eligible,resource,amount,max,used}){
 if(!eligible||!resource||resource==='AP'||resource.toLowerCase()==='ap'||used||amount>=max)return {amount,used};
 return {amount:Math.min(max,amount+1),used:true};
}
export function rescueBonus({successful,maxHP,hp,used}){
 if(!successful||used||hp>=maxHP)return {hp,used};
 return {hp:Math.min(maxHP,hp+Math.floor(maxHP*.1)),used:true};
}
export function tenacityCredit({duration,percent,credit,eligible}){
 if(!eligible||duration<=0)return {duration,credit};
 const total=credit+duration*percent,cut=Math.min(duration,Math.floor(total/100));
 return {duration:duration-cut,credit:total-cut*100};
}
