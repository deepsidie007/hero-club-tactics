// The server stores separate bounded journals for each player. Events contain
// only the information that player was allowed to see at the time of the action.
export type EventKind="move"|"appear"|"vanish"|"strike"|"skill"|"heal"|"guard"|"revive"|"score"|"wall"|"trap"|"portal"|"spring"|"shield"|"control"|"moveStop";
export type StrikeKind="attack"|"counter"|"opportunity"|"skill";
export type EventData={
  kind:EventKind;
  actor?:number;
  target?:number;
  from?:number;
  to?:number;
  amount?:number;
  lethal?:boolean;
  critical?:boolean;
  strike?:StrikeKind;
  push?:boolean;
  skillLevel?:number;
  skyfireCell?:number;
  skillRoute?:0|1;
  status?:string;
  side?:number;
};
export type BattleEvent=EventData & {revision:number;sequence:number;round:number};
export type Journal=[BattleEvent[],BattleEvent[]];
export const EVENT_LIMIT=64;
export function appendEvent(history:Journal,side:number,revision:number,round:number,event:EventData){
  const list=history[side-1];
  const last=list.at(-1);
  list.push({...event,revision,sequence:last?.revision===revision?last.sequence+1:0,round});
  if(list.length>EVENT_LIMIT)list.splice(0,list.length-EVENT_LIMIT);
}
export function eventKey(e:BattleEvent){return e.revision+":"+e.sequence}
