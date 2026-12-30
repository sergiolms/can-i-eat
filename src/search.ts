import {normalize,type Product} from './domain';
import {FOODS,type Food} from './foods';
import {CATALOG_TERMS} from './catalog';

// Search only: approximate matches never become input to the safety rules automatically.
const STOP=new Set(['de','del','la','las','el','los','en','con','y','a']);
const words=(s:string)=>s.split(' ').filter(x=>x&&!STOP.has(x));
function distance(a:string,b:string){
 let prior=new Uint16Array(b.length+1),prev=Uint16Array.from({length:b.length+1},(_,i)=>i),row=new Uint16Array(b.length+1);
 for(let i=1;i<=a.length;i++){
  row[0]=i;
  for(let j=1;j<=b.length;j++){
   row[j]=Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+Number(a[i-1]!==b[j-1]));
   if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])row[j]=Math.min(row[j],prior[j-2]+1);
  }
  const reuse=prior;prior=prev;prev=row;row=reuse;
 }
 return prev[b.length];
}
function wordScore(q:string,w:string){
 if(q===w)return 0;
 if(w.startsWith(q))return 1+Math.min(.8,(w.length-q.length)/20);
 if(q.length>=3&&w.includes(q))return 3;
 if(q.length<3||q.length>48||w.length>48)return Infinity;
 const allowed=q.length>=6?2:1;
 if(Math.abs(q.length-w.length)<=allowed){const n=distance(q,w);if(n<=allowed)return 5+n;}
 // Abbreviated, ordered subsequences (e.g. "jmn" -> "jamon").
 if(q[0]===w[0]&&q.length/w.length>=.55){let i=0;for(const c of w){if(c===q[i])i++}if(i===q.length)return 8;}
 return Infinity;
}
export function matchScore(query:string,target:string){return normalizedScore(normalize(query),normalize(target))}
function normalizedScore(q:string,t:string){
 if(!q||!t)return Infinity;
 if(q===t)return 0;
 if(t.startsWith(q))return 10+Math.min(3,(t.length-q.length)/20);
 if(t.includes(q))return 15+Math.min(3,(t.length-q.length)/20);
 // Bound work for pasted paragraphs. Each meaningful word must match a different target word.
 if(q.length>100)return Infinity;
 const qw=words(q),tw=words(t);if(!qw.length||qw.length>tw.length||qw.length>12)return Infinity;
 const used=new Set<number>();let cost=0;
 for(const a of qw){let best=Infinity,index=-1;for(let i=0;i<tw.length;i++){if(used.has(i))continue;const score=wordScore(a,tw[i]);if(score<best){best=score;index=i}}if(index<0)return Infinity;used.add(index);cost+=best;}
 return 20+cost/qw.length+(tw.length-qw.length)*.2;
}
const index=(foods:Food[])=>foods.map(food=>({food,category:normalize(food.category),fields:[food.name,...food.aliases].map(normalize)}));
const indexed=index(FOODS);
const catalogIndexed=index(CATALOG_TERMS);
function externalScore(q:string,fields:string[],fuzzy:boolean){
 let best=Infinity;
 for(let i=0;i<fields.length;i++){
  const t=fields[i];
  if(t===q)return i?1:0;
  if(t.startsWith(q))best=Math.min(best,10+(i?1:0)+Math.min(3,(t.length-q.length)/20));
  else if(q.length>=3&&t.includes(q))best=Math.min(best,15+(i?1:0)+Math.min(3,(t.length-q.length)/20));
  else if(fuzzy&&q.length>=4&&q.length<=70&&t.length<=100)best=Math.min(best,normalizedScore(q,t)+(i?1:0));
 }
 return best;
}
const queryCache=new Map<string,Food[]>();
export function clearFoodSearchCache(){queryCache.clear()}
export function searchFoods(query:string):Food[]{
 const q=normalize(query);if(!q)return FOODS;
 const hit=queryCache.get(q);if(hit){queryCache.delete(q);queryCache.set(q,hit);return hit}
 const result=calculateFoods(q);queryCache.set(q,result);if(queryCache.size>64)queryCache.delete(queryCache.keys().next().value!);return result;
}
function calculateFoods(q:string):Food[]{
 const local=indexed.map(({food,fields,category},index)=>{
  const score=Math.min(...fields.map((field,i)=>normalizedScore(q,field)+(i?1:0)),category.includes(q)?40:Infinity);
  return {food,index,score};
 }).filter(x=>Number.isFinite(x.score));
 // Keep a one-character query fast and avoid flooding the guide with the external vocabulary.
 if(q.length<2)return local.sort((a,b)=>a.score-b.score||a.index-b.index).map(x=>x.food);
 const direct=catalogIndexed.map(({food,fields},index)=>({food,index:index+FOODS.length,score:externalScore(q,fields,false)}));
 // A direct match is more useful than thousands of approximate possibilities.
 // Use the full fuzzy pass only when neither index has a good literal match.
 const fuzzy=q.length>=4&&!local.some(x=>x.score<18)&&!direct.some(x=>x.score<18);
 const external=(fuzzy?direct.map((r,i)=>({...r,score:Math.min(r.score,externalScore(q,catalogIndexed[i].fields,true))})):direct)
  .filter(x=>Number.isFinite(x.score))
  .map(x=>({...x,score:x.score<=1?x.score+.25:x.score+35}));
 return [...local,...external].sort((a,b)=>a.score-b.score||a.index-b.index).map(x=>x.food);
}
// Remote search results are still fetched from OFF. Reorder only the returned page;
// don't discard useful provider matches that are not in the local vocabulary.
export function rankProducts(products:Product[],query:string){
 return products.map((product,index)=>({product,index,score:Math.min(matchScore(query,product.name),matchScore(query,product.brand)+1,matchScore(query,`${product.name} ${product.brand}`)+2)}))
  .sort((a,b)=>(a.score===b.score?0:a.score<b.score?-1:1)||a.index-b.index).map(x=>x.product);
}
