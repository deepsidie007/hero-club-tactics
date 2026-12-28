import type pg from 'pg';
import {benefitsForLevels,type FacilityBenefits} from './facilityBenefits354.js';
import {validFacility,validLevel,type FacilityLevels} from './facilityTrial344.js';
// Call under the existing world transaction lock, never trust client-provided rates.
export async function loadFacilityBenefits(c:Pick<pg.PoolClient,'query'>,club:string):Promise<FacilityBenefits>{
 const rows=(await c.query('SELECT facility,level FROM facility_levels_353 WHERE club_id=$1',[club])).rows;
 const levels:Partial<FacilityLevels>={};
 for(const row of rows){const id:unknown=row.facility,n=Number(row.level);if(validFacility(id)&&validLevel(n))levels[id]=n;}
 return benefitsForLevels(levels);
}
