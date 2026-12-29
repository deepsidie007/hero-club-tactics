import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {ray} from '../src/hex.ts';
import {extendedTiles} from '../src/mapFeatures.ts';
let seed=359;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%extendedTiles.length};
const pairs=Array.from({length:600},()=>[rand(),rand()]);
const times=[],hash=createHash('sha256');
for(let p=0;p<8;p++){const t=performance.now();for(const [a,b] of pairs)hash.update(JSON.stringify(ray(a,b)));times.push(Math.round((performance.now()-t)*100)/100)}
console.log(JSON.stringify({pairs:pairs.length,passes:times.length,ms:times,totalMs:times.reduce((a,b)=>a+b,0),sha256:hash.digest('hex')}));
