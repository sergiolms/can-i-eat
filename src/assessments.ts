import {analyze,overall} from './engine';
import type {Food} from './foods';
import type {Finding,Product,Profile,Status} from './domain';

export type Assessment={status:Status;reason:string;findings:Finding[]};
export function summarize(findings:Finding[]):Assessment{
 const status=overall(findings);
 // Prefer a concrete safety reason to generic catalogue provenance.
 const primary=findings.find(f=>f.status===status&&f.id!=='catalog-only');
 return {status,reason:primary?.detail||primary?.question||'Confirma los ingredientes y la preparación.',findings};
}
// Local values are deterministic by name and active dietary conditions, not
// supplied by the search ranking or by the name typed before selecting a row.
const foodCache=new Map<string,Assessment>();
export function clearAssessmentCache(){foodCache.clear()}
export function assessFood(food:Food,profile:Profile){
 const key=JSON.stringify([food.name,profile.trimester,profile.stageMode,profile.dueDate,[...profile.conditions].sort()]);
 const hit=foodCache.get(key);if(hit){foodCache.delete(key);foodCache.set(key,hit);return hit}
 const value=summarize(analyze(food.name,profile,'food'));
 foodCache.set(key,value);if(foodCache.size>512)foodCache.delete(foodCache.keys().next().value!);
 return value;
}
export function assessProduct(product:Product,profile:Profile){
 return summarize(analyze(product.name,profile,'product',product));
}
