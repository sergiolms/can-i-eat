import {normalize,type Product} from './domain';
import {FOODS,type Food} from './foods';

// Search only: approximate matches never become input to the safety rules automatically.
const STOP=new Set(['de','del','la','las','el','los','en','con','y','a']);
const words=(s:string)=>s.split(' ').filter(x=>x&&!STOP.has(x));
function distance(a:string,b:string){
 const d=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i===0?j:j===0?i:0));
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
  d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(a[i-1]!==b[j-1]));
  if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
 }
 return d[a.length][b.length];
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
export function matchScore(query:string,target:string){
 const q=normalize(query),t=normalize(target);if(!q||!t)return Infinity;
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
const indexed=FOODS.map(food=>({food,fields:[food.name,...food.aliases]}));
export function searchFoods(query:string):Food[]{
 const q=normalize(query);if(!q)return FOODS;
 return indexed.map(({food,fields},index)=>{
  const score=Math.min(...fields.map((field,i)=>matchScore(q,field)+(i?1:0)),normalize(food.category).includes(q)?40:Infinity);
  return {food,index,score};
 }).filter(x=>Number.isFinite(x.score)).sort((a,b)=>a.score-b.score||a.index-b.index).map(x=>x.food);
}
// Remote search results are still fetched from OFF. Reorder only the returned page;
// don't discard useful provider matches that are not in the local vocabulary.
export function rankProducts(products:Product[],query:string){
 return products.map((product,index)=>({product,index,score:Math.min(matchScore(query,product.name),matchScore(query,product.brand)+1,matchScore(query,`${product.name} ${product.brand}`)+2)}))
  .sort((a,b)=>(a.score===b.score?0:a.score<b.score?-1:1)||a.index-b.index).map(x=>x.product);
}
