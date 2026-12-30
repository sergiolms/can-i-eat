import {normalize} from './domain';
import {FOODS,type Food} from './foods';
import taxonomy from './data/off-taxonomy.json';

// The curated guide and imported vocabulary are separate. OFF names are not
// medical evidence. They are only discoverable terms, never blanket approval.
const reviewedByName=new Map<string,Food>();
for(const f of FOODS)for(const term of [f.name,...f.aliases]){
 const key=normalize(term);
 if(!reviewedByName.has(key))reviewedByName.set(key,f);
}
// Exact canonical name takes precedence over an alias with the same spelling.
for(const f of FOODS)reviewedByName.set(normalize(f.name),f);
export const findReviewedFood=(text:string)=>reviewedByName.get(normalize(text));
const dictionary=new Map<string,Food>();
for(const row of taxonomy.entries){
 const [name,aliases]=row as [string,string[]];
 const key=normalize(name);
 if(!key||reviewedByName.has(key)||dictionary.has(key))continue;
 const uniqueAliases=[...new Set(aliases)].filter(a=>!reviewedByName.has(normalize(a))&&normalize(a)!==key);
 dictionary.set(key,{name,aliases:uniqueAliases,category:'Catálogo adicional',icon:'🍽️',status:'unknown',detail:'Nombre disponible en la taxonomía de Open Food Facts; no tiene una ficha específica de seguridad alimentaria en el embarazo.',source:'off-taxonomy'});
}
export const CATALOG_TERMS=[...dictionary.values()];
const externalNames=new Set<string>();
for(const f of CATALOG_TERMS)for(const n of [f.name,...f.aliases])externalNames.add(normalize(n));
export function isCatalogOnly(text:string){const n=normalize(text);return !reviewedByName.has(n)&&externalNames.has(n)}
