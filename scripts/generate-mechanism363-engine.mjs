// Generates an isolated browser-lab engine from the existing live source.
// Do not import this engine into live routes, servers, practice, or persisted battles.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const canonical=readFileSync('src/hex.ts','utf8');
let x=canonical.replaceAll(' from "./',' from "../');
function patch(a,b){assert.equal(x.split(a).length,2,a);x=x.replace(a,b)}
patch('export type Lineup=','export type LabProfile="reference"|"soulCommand"|"markRetreat"|"fort"|"iceGear"|"tenacityGear";\nexport type Lineup=');
patch('options?:{mode:1|3|5;positions?:[number[],number[]]}','options?:{mode:1|3|5;positions?:[number[],number[]];labProfile?:LabProfile}');
patch('    units,\n    mapId,','    units,\n    labProfile:options?.labProfile??"reference" as LabProfile,\n    mapId,');
patch('u.guard = u.hit = u.counter = u.exposed = false;','u.guard = u.hit = u.counter = u.exposed = false;\n  if(s.labProfile==="soulCommand"&&u.id===8&&s.units[1].gearUsed.studySoulCommand!==s.round-1)u.hit=true;');
patch('else if (id === 1) {\n      if (t.hp) t.slow = 2;','else if (id === 1) {\n      if(s.labProfile==="soulCommand")u.gearUsed.studySoulCommand=s.round;\n      if (t.hp) t.slow = 2;');
patch('const foes=alive(s).filter(e=>melee(e)&&e.op!==s.round','const foes=alive(s).filter(e=>(s.labProfile!=="soulCommand"||e.id!==8)&&melee(e)&&e.op!==s.round');
patch('      for(const e of foes)e.op=s.round;','      if(s.labProfile==="markRetreat"&&u.id===2&&foes.length&&u.gearUsed.studyRetreatRound===s.round){u.gearUsed.studyRetreatRound=-1;foes.length=0;}\n      for(const e of foes)e.op=s.round;');
patch('      strike(s, u, t, 1);','      if(s.labProfile==="markRetreat"&&u.id===2&&t.mark>0)u.gearUsed.studyRetreatRound=s.round;\n      strike(s, u, t, 1);');
patch('    mult*(hunt?','    mult*(s.labProfile==="markRetreat"&&u.id===2&&basic&&t.mark>0?1.35:1)*(s.labProfile==="fort"&&u.id===12&&basic&&s.objects.some(f=>f.kind==="wall"&&f.owner===12&&f.hp&&distance(u.pos,f.pos)===1)?1.4:1)*(hunt?');
// V3.0.64: isolated terrain and control candidates. Reference is untouched.
patch('function eject(s: State, origin: number) {',`export const labIceCells=[62,63,64,75] as readonly number[];
export function labApplyControl(s:State,t:State["units"][number],kind:"root"|"stun",duration:number){
 if(s.labProfile!=="tenacityGear"){t[kind]=kind==="stun"?duration:Math.max(t[kind],duration);return;}
 const added=Math.max(0,duration-t[kind]),percent=Math.min(20,gearOf(t).bonus.tenacity);
 if(!added)return;
 const total=(t.gearUsed.studyTenacityCredit??0)+added*percent,cut=Math.min(added,Math.floor(total/100));
 t[kind]+=added-cut;t.gearUsed.studyTenacityCredit=total-cut*100;
 t.gearUsed.studyTenacityBlocked=(t.gearUsed.studyTenacityBlocked??0)+cut;
}
function eject(s: State, origin: number) {`);
patch('if(t.hp)t.stun=1;','if(t.hp)labApplyControl(s,t,"stun",1);');
patch('t.root=Math.max(t.root,1);','labApplyControl(s,t,"root",1);');
patch('      if(!u.hp||u.pos<0||u.ap===0||u.moves===0)break;',`      if(s.labProfile==="iceGear"&&u.hp&&u.pos===next&&labIceCells.includes(next)){
        const q=2*cells[next].q-cells[from].q,r=2*cells[next].r-cells[from].r;
        const dest= cells.findIndex(t=>t.q===q&&t.r===r);
        if(dest>=0&&onBoard(s.mapId,dest)&&empty(s,dest)){
          if(hasGear(u,"冰滑")&&unused(u,"studyIceRound",s.round)){useGear(u,"studyIceRound",s.round);}
          else{const seen=seenSides(s,u);u.pos=dest;u.gearUsed.studySlides=(u.gearUsed.studySlides??0)+1;moveReport(s,u,next,seen);trapEntry(s,u);if(u.hp)zoneStep(s,u);wolf(s);break;}
        }
      }
      if(!u.hp||u.pos<0||u.ap===0||u.moves===0)break;`);
const digest=createHash('sha256').update(canonical).digest('hex');
mkdirSync('src/lab363',{recursive:true});
writeFileSync('src/lab363/engine.ts','// Generated from src/hex.ts SHA256 '+digest+'; candidate-only, not used by server.\n'+x);
