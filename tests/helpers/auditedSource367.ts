import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
// Historical evidence retains its original source hash. Only these exact, tested
// V3.0.67 telemetry additions and V3.0.82 HP rule are reversible; any other engine change fails hash checks.
export function auditedSource367(name:string){
 let s=readFileSync("src/"+name+".ts","utf8"); 
 // Reports 358–365 predate full-strength attacks. Verify their original rules only.
 if(name==="rules"){
  reverse("// Living attackers retain full power regardless of remaining HP.\n  const a = hp > 0 ? attack : 0;","const a = (attack * hp) / maxHP;");
  return s;
 }
 if(name!=="hex")return s;
 function reverse(a:string,b:string,count=1){assert.equal(s.split(a).length-1,count,"unexpected instrumentation: "+a);s=s.replaceAll(a,b);}
 // Historical reports predate the visibility-filtered skyfire animation coordinate.
 reverse("...(u.id===11&&n.route===0&&level===8&&(side===u.side||alive(s).some(v=>v.side===side&&cellSight(s,v,k)&&sightLine(s,v,k)))?{skyfireCell:k}:{}),","");
 reverse("metricAltar,finishedReport,newTacticalMetrics,tacticalSpend,tacticalAction,tacticalUnused,tacticalScore,type ActionKind","metricAltar,finishedReport");
 reverse('\n// Record actual debits at the point of payment, not net AP differences (refunds and turn reset may intervene).\nfunction spend(s:State,u:Unit,kind:ActionKind,cost:number){u.ap-=cost;tacticalSpend(s.metrics.tactical!,u,kind,cost);}',"");
 reverse("s.metrics??=newMetrics(s.version);s.metrics.tactical??=newTacticalMetrics(s.version);","s.metrics??=newMetrics(s.version);");
 reverse("s.score[i]++;tacticalScore(s.metrics.tactical!,s.round,s.version+1,i+1,s.score);","s.score[i]++;");
 reverse('spend(s,u,"interact",2);','u.ap-=2;');
 reverse('spend(s,u,"skill",cost);','u.ap -= cost;');
 reverse('spend(s,u,("branch"+level) as ActionKind,skillCost(u,n.ap!,isSpell(u.id)));','u.ap-=skillCost(u,n.ap!,isSpell(u.id));',2);
 reverse('spend(s,u,"burrow",1);','u.ap--;');
 reverse('spend(s,u,"gear",2);','u.ap-=2;');
 reverse('spend(s,u,"move",moveAP);','u.ap-=moveAP;');
 reverse('spend(s,u,"attack",2);','u.ap -= 2;');
 reverse('spend(s,u,"swap",3);','u.ap -= 3;');
 reverse('tacticalUnused(s.metrics.tactical!,u,u.ap);u.ap = 0;','u.ap = 0;');
 reverse('metricAct(s.metrics,u);tacticalAction(s.metrics.tactical!,u,action);','metricAct(s.metrics,u);');
 return s;
}
