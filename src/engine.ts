import {normalize, ORDER, type Condition, type Finding, type Product, type Profile, type SourceId, type Status} from './domain';
import {FOODS,type Food} from './foods';
type Rule = {id:string;match:RegExp;status:Status;title:string;detail:string;question?:string;source?:SourceId;unless?:RegExp};
const rules:Rule[]=[
 {id:'mercury',match:/\b(atun rojo|thunnus thynnus|pez espada|emperador|tiburon|cazon|marrajo|tintorera|mielga|pintarroja|lucio)\b/,status:'avoid',title:'Pescado con alto contenido en mercurio',detail:'Evita estas especies aunque estén cocinadas.',source:'mercury',question:'¿Se puede sustituir por otra especie?'},
 {id:'alcohol',match:/\b(vino|cerveza|cava|licor|whisky|ron|brandy|coñac|conac|vodka|pedro ximenez|jerez|marsala|alcohol etilico|etanol|sangria|sidra)\b/,unless:/\b(vinagre de (vino|jerez|sidra)|sin alcohol|0 0)\b/,status:'avoid',title:'Alcohol',detail:'Evita productos que contienen alcohol. Cocinarlo no garantiza eliminarlo.',question:'¿Existe una versión sin alcohol?'},
 {id:'no-alcohol',match:/\b(sin alcohol|0 0)\b/,status:'check',title:'Comprueba el alcohol residual',detail:'Comprueba que el contenido declarado sea 0,0 % y verifica los demás ingredientes.'},
 {id:'raw-meat',match:/\b(steak tartar|carpaccio de (ternera|carne)|carne cruda|carne poco hecha|solomillo poco hecho|carne al punto|tartar de ternera)\b/,status:'avoid',title:'Carne cruda o poco hecha',detail:'Evita preparaciones de carne insuficientemente cocinada.',question:'¿Puedes pedir la carne completamente cocinada?'},
 {id:'raw-fish',match:/\b(sashimi|ceviche|pescado crudo|atun crudo|salmon crudo|tartar de (salmon|atun|pescado)|carpaccio de (atun|salmon|pescado)|ostras crudas|almejas crudas|mejillones crudos)\b/,status:'avoid',title:'Pescado o marisco crudo',detail:'Evita el pescado y los moluscos crudos.',question:'¿Tienen una preparación completamente cocinada?'},
 {id:'sushi',match:/\bsushi\b/,status:'check',title:'Comprueba el relleno del sushi',detail:'Si lleva pescado crudo, evítalo. Confirma la higiene, la cocción y la ausencia de contacto con pescado crudo.',question:'¿El relleno está cocinado y se prepara por separado?'},
 {id:'smoked',match:/\b(salmon ahumado|pescado ahumado|atun ahumado|boquerones en vinagre|pescado marinado|salazones|mojama)\b/,status:'avoid',title:'Pescado ahumado, marinado o curado',detail:'Evita el pescado ahumado refrigerado o marinado sin cocinar. En los curados confirma la preparación.',question:'¿Está completamente cocinado o tiene una alternativa?'},
 {id:'cured',match:/\b(jamon (?:serrano|iberico|curado|de bellota)|chorizo|fuet|salchichon|salami|lomo embuchado|cecina|sobrasada)\b/,status:'avoid',title:'Curado cárnico',detail:'Sin inmunidad a toxoplasma confirmada, evita los curados crudos. Si se cocinan suficientemente (más de 70 °C durante dos minutos en el centro), la valoración cambia.',question:'¿Se cocina completamente, también en el centro?'},
 {id:'ham',match:/\bjamon\b/,unless:/\bjamon (?:serrano|iberico|curado|de bellota)\b/,status:'check',title:'Tipo y preparación del jamón',detail:'Confirma si es curado, loncheado o un ingrediente completamente cocinado.',question:'¿Qué tipo de jamón es? ¿Se cocina por completo?'},
 {id:'sliced',match:/\b(fiambre|mortadela|jamon york|jamon cocido loncheado|pavo loncheado|queso loncheado|queso rallado)\b/,status:'avoid',title:'Producto loncheado o rallado industrial',detail:'AESAN recomienda evitar productos cárnicos loncheados y queso industrial loncheado o rallado.',question:'¿Se trata de un producto industrial loncheado/rallado?'},
 {id:'unpasteurized',match:/\b(leche cruda|leche no pasteurizada|queso de leche cruda|sin pasteurizar)\b/,status:'avoid',title:'Lácteo no pasteurizado',detail:'Evita la leche cruda; en quesos frescos y blandos confirma la pasteurización.',question:'¿Hay una alternativa pasteurizada?'},
 {id:'cheese',match:/\b(quesos?|mozzarella|burrata|brie|camembert|roquefort|gorgonzola|ricotta|requeson|parmesano|cheddar)\b/,status:'check',title:'Tipo de queso y pasteurización',detail:'Comprueba el tratamiento de la leche, presentación, conservación y retira la corteza.',question:'¿Es de leche pasteurizada? ¿Se sirve sin corteza?'},
 {id:'dairy',match:/\b(leche|yogur|yogurt|nata|kefir)\b/,unless:/\b(leche cruda|leche no pasteurizada|leche en polvo|leche uht|leche pasteurizada|leche esterilizada|leche de (soja|almendra|avena))\b/,status:'check',title:'Tratamiento de los lácteos',detail:'Comprueba que los lácteos se han pasteurizado o esterilizado y respeta su conservación.',question:'¿Son pasteurizados o UHT?'},
 {id:'raw-egg',match:/\b(huevo crudo|huevos crudos|yema liquida|yema cruda|merengue crudo)\b/,status:'avoid',title:'Huevo crudo',detail:'Evita huevos crudos o insuficientemente cocinados.',question:'¿Puede servirse completamente cocinado?'},
 {id:'egg-sauce',match:/\b(mayonesa|mahonesa|alioli|salsa cesar|tiramisu|mousse|merengue|helado casero)\b/,status:'check',title:'Posible huevo crudo',detail:'Comprueba el uso de huevo pasteurizado, la cocción y la conservación; algunos postres también llevan alcohol.',question:'¿Está elaborado con huevo pasteurizado y sin alcohol?'},
 {id:'egg',match:/\b(huevos?|tortilla)\b/,unless:/\b(huevo cocido|huevo duro|huevos cocidos|huevo (?:liquido )?pasteurizado|huevo en polvo)\b/,status:'check',title:'Cocción del huevo',detail:'Confirma que está completamente cocinado o que se emplea huevo pasteurizado cuando corresponde.',question:'¿La clara y la yema están bien hechas?'},
 {id:'sprouts',match:/\b(brotes crudos|germinados|brotes de soja|alfalfa cruda)\b/,status:'avoid',title:'Germinados crudos',detail:'Evita los brotes crudos.',question:'¿Se pueden retirar o servir completamente cocinados?'},
 {id:'produce',match:/\b(ensaladas?|lechuga|rucula|canónigos|canonigos|hojas crudas|verdura cruda|tomate fresco|fruta cortada|espinaca cruda)\b/,status:'check',title:'Verduras y frutas crudas',detail:'La higiene de los vegetales crudos importa. Si no se puede confirmar su lavado y desinfección, elige una opción cocinada.',question:'¿Se han lavado y desinfectado correctamente?'},
 {id:'tomato',match:/\btomate\b/,unless:/\b(confitura de tomate|mermelada de tomate|tomate frito|tomate cocinado|tomate asado|salsa de tomate|tomate en conserva)\b/,status:'check',title:'Preparación del tomate',detail:'Comprueba si se sirve crudo y, en tal caso, su higiene.',question:'¿El tomate está cocinado o correctamente lavado?'},
 {id:'pate',match:/\b(pate|foie)\b/,status:'check',title:'Paté o foie',detail:'Evita patés refrigerados; confirma la presentación y consulta si contiene hígado.',question:'¿Es refrigerado o conserva esterilizada?'},
 {id:'packed',match:/\b(sandwich envasado|ensalada envasada|bocadillo envasado)\b/,status:'avoid',title:'Preparado envasado listo para comer',detail:'AESAN aconseja evitar estas preparaciones con vegetales, huevos, carnes o pescado.'},
 {id:'meat',match:/\b(pollo|pavo|ternera|cerdo|secreto iberico|cordero|carne|hamburguesa|solomillo|entrecot|chuleta|bacon|beicon|salchichas)\b/,status:'check',title:'Cocción de carne',detail:'Confirma cocción completa (más de 70 °C durante al menos dos minutos en el centro).',question:'¿Puedes pedirlo completamente hecho?'},
 {id:'fish',match:/\b(pescado|atun|bonito|salmon|merluza|bacalao|dorada|lubina|rape|gambas?|langostinos?|mejillones?|almejas?|ostras?|pulpo|calamar|sepia|cangrejo|marisco)\b/,status:'check',title:'Cocción y especie',detail:'Confirma cocción completa y comprueba la especie; evita las de alto mercurio.',source:'mercury',question:'¿Qué especie es y está completamente cocinada?'},
 {id:'caffeine',match:/\b(cafe|cafeina|te negro|te verde|mate|cola|bebida de cola)\b/,status:'check',title:'Cafeína',detail:'Ten en cuenta la cafeína del conjunto de alimentos y bebidas; consulta tus pautas individuales.'},
 {id:'energy',match:/\b(bebida energetica|bebidas energeticas|red bull|monster energy)\b/,status:'avoid',title:'Bebida energética',detail:'AESAN recomienda evitar las bebidas energéticas.'},
 {id:'juice',match:/\b(zumo|jugo)\b/,unless:/\b(zumo pasteurizado|zumo recien exprimido)\b/,status:'check',title:'Preparación del zumo',detail:'Verifica pasteurización si está envasado, o que esté recién exprimido higiénicamente.',question:'¿Es pasteurizado o recién exprimido?'},
 {id:'herbs',match:/\b(infusion|cantueso|manzanilla|melisa|tila|suplemento)\b/,status:'unknown',title:'Seguridad de la planta o suplemento',detail:'No puede valorarse sin identificar la sustancia y consultar a un profesional sanitario.'},
 {id:'frozen',match:/\b(frutas congeladas|verduras congeladas|espinacas congeladas)\b/,status:'check',title:'Instrucciones de cocción',detail:'Si el envase indica cocinar antes de consumir, no las consumas directamente.'}
];
const allergyMap:Partial<Record<Condition,{tags:string[];words:RegExp}>>={
 milk:{tags:['milk'],words:/\b(leche|lactosa|suero de leche|caseina|queso|yogur|mantequilla|nata|crema de leche|mozzarella|burrata|brie)\b/},
 gluten:{tags:['gluten','wheat','barley','rye','oats','spelt','kamut'],words:/\b(trigo|cebada|centeno|espelta|gluten|avena|pan|pasta|harina de trigo|fideos|galletas|croquetas)\b/},
 fish:{tags:['fish'],words:/\b(pescado|atun|bonito|salmon|merluza|bacalao|anchoas?|boquerones?|dorada|lubina|rape|sardinas?)\b/},
 shellfish:{tags:['crustaceans','molluscs'],words:/\b(marisco|gambas?|camarones?|langostinos?|cangrejo|mejillones?|almejas?|ostras?|pulpo|calamar|sepia|berberechos?|langosta|cigalas?)\b/},
 nuts:{tags:['nuts'],words:/\b(frutos secos|almendras?|avellanas?|nueces|nuez|pistachos?|anacardos?|pacanas?|macadamia)\b/},
 peanuts:{tags:['peanuts'],words:/\b(cacahuetes?|mani)\b/},
 egg:{tags:['eggs'],words:/\b(huevos?|albumina|ovoproducto|mayonesa|tortilla)\b/},
 soy:{tags:['soybeans'],words:/\b(soja|soya|tofu|lecitina de soja)\b/},
 sesame:{tags:['sesame-seeds'],words:/\b(sesamo|tahini|ajonjoli)\b/},
 celery:{tags:['celery'],words:/\b(apio)\b/},
 mustard:{tags:['mustard'],words:/\b(mostaza)\b/},
 lupin:{tags:['lupin'],words:/\b(altramuces?|altramuz)\b/},
 sulphites:{tags:['sulphur-dioxide-and-sulphites','sulphites'],words:/\b(sulfitos|sulfito|dioxido de azufre|e22[0-8])\b/}
};
const allergyLabels:Partial<Record<Condition,string>>={milk:'leche',gluten:'gluten',fish:'pescado',shellfish:'marisco',nuts:'frutos secos',peanuts:'cacahuete',egg:'huevo',soy:'soja',sesame:'sésamo',celery:'apio',mustard:'mostaza',lupin:'altramuz',sulphites:'sulfitos'};
function sourceFinding(food:Food):Finding{return {id:'food',status:food.status,title:food.name,detail:food.detail,question:food.question,source:food.source,matched:food.name}}
export function searchFoods(query:string){const q=normalize(query);return FOODS.filter(f=>!q || [f.name,...f.aliases,f.category].some(s=>normalize(s).includes(q))).sort((a,b)=>Number(normalize(b.name)===q)-Number(normalize(a.name)===q))}
function exactFood(text:string){const n=normalize(text);return FOODS.find(f=>[f.name,...f.aliases].some(x=>normalize(x)===n))}
export function overall(findings:Finding[]):Status{return ORDER.find(s=>findings.some(f=>f.status===s))||'unknown'}
function splitTraceIngredients(text:string){
 const marker=/\b(?:puede(?:n)? contener(?: trazas de)?|trazas de|may contain(?: traces of)?)\b/i.exec(text);
 return marker?{ingredients:text.slice(0,marker.index),traces:text.slice(marker.index+marker[0].length)}:{ingredients:text,traces:''};
}
function allergyFindings(text:string,profile:Profile,product?:Product):Finding[]{
 const t=normalize(text);const out:Finding[]=[];
 for(const cond of profile.conditions){
  const a=allergyMap[cond];
  if(a){
   const label=allergyLabels[cond]||cond;
   const tagged=product?.allergens.some(x=>a.tags.includes(x.replace(/^en:/,'')))||false;
   const trace=(product?.traces.some(x=>a.tags.includes(x.replace(/^en:/,'')))||false)||(product? a.words.test(normalize(splitTraceIngredients(product.ingredients).traces)):false);
   const m=t.match(a.words);
   const negated=m && new RegExp('(?:sin|libre de) '+m[0]+'\\b').test(t);
   const verified=tagged;
   out.push({id:'allergy-'+cond,status:verified||trace?'avoid':'check',title:verified?'Contiene '+label:trace?'Posibles trazas de '+label:m&&!negated?'Posible presencia de '+label:'Comprueba '+label,detail:verified||trace?'Según el etiquetado registrado, existe presencia o riesgo de contacto. No lo consumas si no es compatible con tu pauta médica.':'El nombre o la ausencia de coincidencias no garantiza que esté libre del alérgeno. Confirma la etiqueta completa y la contaminación cruzada con el fabricante o personal.',matched:verified||trace?label:m?.[0],source:'allergens',question:'¿Puedes confirmar ingredientes, trazas y contaminación cruzada?'});
  }
  if(cond==='lactose'){
   const dairy=/\b(leche|lactosa|nata|suero|queso|yogur)\b/.test(t);const free=/\b(sin lactosa|0 lactosa)\b/.test(t);
   out.push({id:'lactose',status:'check',title:free?'Sin lactosa declarado':'Intolerancia a la lactosa',detail:free?'Comprueba la declaración en el envase. No equivale a ausencia de proteína láctea.':dairy?'Puede contener lactosa; verifica la cantidad o el etiquetado y tu tolerancia individual.':'Comprueba los ingredientes y tu tolerancia; no podemos garantizar ausencia de lactosa.',source:'allergens',question:'¿Contiene lactosa?'});
  }
  if(cond==='fructose')out.push({id:'fructose',status:'check',title:'Malabsorción de fructosa',detail:'La tolerancia depende de cantidades y del conjunto de ingredientes; revisa tu pauta clínica, no excluyas alimentos automáticamente.',source:'allergens'});
  if(cond==='gestational')out.push({id:'gestational',status:'check',title:'Diabetes gestacional',detail:'No se puede determinar la adecuación glucémica únicamente por los ingredientes. Ten en cuenta las raciones, hidratos y las indicaciones de tu equipo sanitario.',source:'aesan'});
 }
 return out;
}
export function analyze(text:string,profile:Profile,kind:'food'|'menu'|'product'='food',product?:Product):Finding[]{
 const found:Finding[]=[];
 const exact=kind==='food'?exactFood(text):undefined;
 if(exact)found.push(sourceFinding(exact));
 const allergyBody=[text,product?.ingredients||'',...(product?.categories||[]).map(x=>x.replace(/^en:/,'').replace(/-/g,' '))].join('; ');
 const ingredientParts=splitTraceIngredients(product?.ingredients||'');
 const body=[text,ingredientParts.ingredients].join('; ');
 const spanishIngredients=product?.ingredientsLanguage==='es'||/\b(harina|azucar|huevo|mantequilla|aceite|leche|agua|sal)\b/.test(normalize(ingredientParts.ingredients));
 const baked=kind==='product'&&!!product?.ingredients&&spanishIngredients&&/\b(magdalenas?|bizcochos?|galletas?|pan tostado|tostadas|pan integral|bollos?|madeleines|biscuits)\b/.test(normalize([text,...(product?.categories||[])].join(' ')))&&!/\b(relleno|rellena|crema|crudo|sin hornear|masa cruda)\b/.test(normalize(text));
 // Separate independent clauses to avoid treating preparation of one ingredient as preparation of another.
 const clauses=body.split(/[,;·\n]/).map(normalize).filter(Boolean);
 if(!exact || kind!=='food'){
  for(const rule of rules){
   const match=clauses.map(clause=>({clause,m:clause.match(rule.match)})).find(({clause,m})=>m&&!rule.unless?.test(clause));
   if(!match?.m)continue;
   if(baked&&rule.id==='egg')continue;
   // A clearly expressed preparation attached to the matched ingredient can soften a
   // curado warning to a question, never to an unconditional green result.
   if(rule.id==='cured' && new RegExp(match.m[0]+' (?:bien )?(?:cocinado|cocida|cocido|horneado|horneada|rehogado|rehogada)\\b').test(match.clause)){
    found.push({id:rule.id,status:'check',title:'Curado con cocción indicada',detail:'El plato indica cocción del curado. Comprueba que se alcanzó más de 70 °C durante dos minutos en todo el centro.',question:'¿Está completamente cocinado y no añadido después?',source:'aesan',matched:match.m[0]});
   }else found.push({id:rule.id,status:rule.status,title:rule.title,detail:rule.detail,question:rule.question,source:rule.source||'aesan',matched:match.m[0]});
  }
  if(!found.length){
    const simple=exactFood(text);
    const ingredientText=normalize(ingredientParts.ingredients);
    const productSimple=kind==='product'&&ingredientText?FOODS.find(f=>f.status==='ok'&&[f.name,...f.aliases].some(x=>normalize(x)===ingredientText)):undefined;
    if(baked)found.push({id:'baked',status:'ok',title:'Producto de panadería o repostería horneado',detail:'Si es un producto horneado listo para comer, sin rellenos crudos ni ingredientes de riesgo añadidos posteriormente, puede ser compatible. Comprueba el envase real, la fecha y la conservación.',source:'aesan',question:'Confirma que es el producto horneado listo para consumir.'});
    else if(productSimple)found.push({...sourceFinding(productSimple),detail:productSimple.detail+' Contrasta la lista del envase y conserva la preparación adecuada.'});
    else if(simple&&kind==='menu'&&simple.status==='ok')found.push({...sourceFinding(simple),detail:simple.detail+' Confirma los ingredientes no indicados en la carta.'});
    else if(simple&&kind==='menu'&&simple.status!=='ok')found.push(sourceFinding(simple));
    else found.push({id:'insufficient',status:'unknown',title:'No hay datos suficientes',detail:'No encontrar un riesgo explícito no demuestra que este alimento sea seguro. Hace falta confirmar ingredientes, higiene y preparación.',source:'aesan',question:kind==='menu'?'¿Qué ingredientes lleva y cómo se prepara?':undefined});
  }
 }
 if(product?.ingredientsLanguage&&product.ingredientsLanguage!=='es')found.push({id:'language',status:'unknown',title:'Ingredientes en otro idioma',detail:'Parte del análisis utiliza reglas en español. Revisa la etiqueta en español antes de decidir.',source:'off'});
 if(product&&!product.ingredients.trim())found.push({id:'missing-ingredients',status:'unknown',title:'Falta la lista de ingredientes',detail:'El registro no contiene ingredientes legibles. Comprueba el envase antes de decidir.',source:'off'});
 return [...found,...allergyFindings(allergyBody,profile,product)];
}
export function splitMenu(text:string):string[]{
 const lines=text.replace(/\r/g,'').split(/\n+/).map(x=>x.replace(/^\s*[-•–]\s*/,'').replace(/\s+\d{1,3}(?:[.,]\d{1,2})?\s*(?:€|eur)\s*$/i,'').trim()).filter(x=>x.length>2 && /[a-záéíóúñ]/i.test(x) && !/^(?:entrantes|postres|bebidas|principales|carnes|pescados|menu|menú|alérgenos|alergenos|precio|carta|tapas|raciones|suplementos|iva incluido)\s*[:.]?$/i.test(x));
 const joined:string[]=[];
 for(const l of lines){if(joined.length && (/^\(/.test(l)||/^[,]/.test(l)||/[,(:]$/.test(joined[joined.length-1])))joined[joined.length-1]+=' '+l;else joined.push(l)}
 return joined.slice(0,200);
}
