/** Rebuild the public reference vectors only when recipes or pinned model change. */
import { readFile, writeFile } from 'node:fs/promises';
import { pipeline, env } from '@huggingface/transformers';
const recipes=JSON.parse(await readFile('src/features/menu/ai/recipes.json','utf8'));
const model='Xenova/paraphrase-multilingual-MiniLM-L12-v2';
const revision='2c4055b12046f11709e9df2c122e59ffbdc2f900';
if(process.env.MODEL_CACHE)env.cacheDir=process.env.MODEL_CACHE;
const embed=await pipeline('feature-extraction',model,{revision,dtype:'q8',device:'cpu'});
const names=recipes.flatMap(r=>r.names);
const vectors=[];
try {
 for(const name of names) {
   const result=await embed(name,{pooling:'mean',normalize:true});
   const v=result.tolist()[0].map(x=>Math.round(x*10000));
   vectors.push(v);
 }
 await writeFile('src/features/menu/ai/references.json',JSON.stringify({model,revision,names,vectors})+'\n');
 console.log('Generated',vectors.length,'reference vectors.');
} finally { await embed.dispose(); }
