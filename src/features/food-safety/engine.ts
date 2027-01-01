import {
  normalize,
  ORDER,
  type Condition,
  type Finding,
  type Product,
  type Profile,
  type SourceId,
  type Status,
} from '../../shared/domain';
import { cheeseNames, cheesePattern, milkPattern, dairyEvidence } from './dairy';
import { FOODS, type Food } from './foods';
import { findReviewedFood, isCatalogOnly, catalogContext } from './catalog';
type Rule = {
  id: string;
  match: RegExp;
  status: Status;
  title: string;
  detail: string;
  question?: string;
  source?: SourceId;
  unless?: RegExp;
  productCheck?: boolean;
};
const cooking =
  'Apto si está completamente cocinado (más de 70 °C durante al menos dos minutos en el centro), sin partes crudas y con una manipulación y conservación adecuadas.';
const familyNames = (context: string) =>
  FOODS.filter((f) => f.context === context)
    .flatMap((f) => [f.name, ...f.aliases])
    .map(normalize)
    .filter((n) => n && n !== 'buey')
    .map((n) => n.replace(/[.*+?^$${}()|[\]\\]/g, '\\$&'))
    .join('|');
const meatNames =
  'pollos?|pavos?|ternera|vacuno|buey(?! de mar)|cerdo|secreto(?: iberico| de cerdo)?|cordero|carne|hamburguesas?|solomillos?|entrecots?|chuletones?|chuletas?|costillas?|bacon|beicon|salchichas?|filetes? de (?:ternera|cerdo|pollo)|' +
  familyNames('meat-cook') +
  '|conejos?|patos?|codornices?|gallinas?|cabritos?';
const safeFishNames =
  'salmon|merluza|pescadilla|bacalao|dorada|lubina|lenguado|rape|sardinas?|caballas?|truchas?|calamar(?:es)?|sepias?|chipirones?|pulpos?|gambas?|langostinos?|camarones?|cangrejos?|cigalas?|langostas?|pota|choco|' +
  familyNames('fish-cook');
const fishNames =
  'salmon|merluza|pescadilla|bacalao|dorada|lubina|lenguado|rape|sardinas?|caballas?|truchas?|calamar(?:es)?|sepias?|chipirones?|pulpos?|gambas?|langostinos?|camarones?|cangrejos?|cigalas?|langostas?|pota|choco|mejillones?|almejas?|ostras?|berberechos?|navajas?|atun|bonito|pescado|marisco|boquerones?|boqueron|anchoas?|vieiras?|coquinas?|zamburinas?|canadillas?|percebes?|' +
  safeFishNames;
const undercooked =
  '(?:crudo|cruda|crudos|crudas|poco (?:hech[oa]s?|cocinad[oa]s?|cocid[oa]s?)|medio hech[oa]s?|al punto(?: menos)?|a medio hacer|vuelta y vuelta|medium rare|rare|semicrud[oa]s?|sin cocinar|sin hacer|sangrante)';
const attached = (names: string, preparation: string) =>
  new RegExp(
    '\\b(?:' +
      names +
      ')(?: (?:angus|iberic[oa]s?|roj[oa]s?|claro|fresc[oa]s?|picad[oa]s?))? ' +
      preparation +
      '\\b|\\b' +
      preparation +
      ' (?:' +
      names +
      ')\\b'
  );
// Only an explicitly attached treatment can soften a specific ingredient's warning.
const pasteurizedCheese = new RegExp('\\b(?:' + cheeseNames + ') (?:de leche pasteurizada|pasteurizad[oa])\\b');
const pasteurizedSauce =
  /\b(?:mayonesa|mahonesa|alioli) (?:con|de|elaborad[oa] con) huevos? (?:liquidos? )?pasteurizad[oa]s?\b/;
const rules: Rule[] = [
  {
    id: 'mercury',
    match:
      /\b(atun rojo|thunnus thynnus|pez espada|emperador|tiburon|cazon|marrajo|tintorera|mielga|pintarroja|lucio)\b/,
    status: 'avoid',
    title: 'Pescado con alto contenido en mercurio',
    detail: 'Evita estas especies aunque estén cocinadas.',
    source: 'mercury',
    question: '¿Se puede sustituir por otra especie?',
  },
  {
    id: 'alcohol',
    match:
      /\b(vino|cerveza|cava|licor|whisky|ron|brandy|coñac|conac|vodka|pedro ximenez|jerez|marsala|alcohol etilico|etanol|sangria|sidra)\b/,
    unless:
      /\b(vinagre de (?:vino|jerez|sidra)|(?:vino|cerveza|cava|sidra) (?:sin alcohol|0 0)|sin alcohol|0 0)\b/,
    status: 'avoid',
    title: 'Alcohol',
    detail: 'Evita productos que contienen alcohol. Cocinarlo no garantiza eliminarlo.',
    question: '¿Existe una versión sin alcohol?',
  },
  {
    id: 'no-alcohol',
    match: /\b(sin alcohol|0 0)\b/,
    status: 'check',
    title: 'Comprueba el alcohol residual',
    detail: 'Comprueba que el contenido declarado sea 0,0 % y verifica los demás ingredientes.',
  },
  {
    id: 'raw-meat',
    match: new RegExp(
      '\\b(?:steak tartar|carpaccio de (?:' +
        meatNames +
        ')|tartar de (?:' +
        meatNames +
        '))\\b|' +
        attached(meatNames, undercooked).source
    ),
    status: 'avoid',
    title: 'Carne cruda o poco hecha',
    detail: 'Evita preparaciones de carne insuficientemente cocinada.',
    question: '¿Puedes pedir la carne completamente cocinada?',
  },
  {
    id: 'raw-fish',
    match: new RegExp(
      '\\b(?:sashimi|ceviche|tartar de (?:' +
        fishNames +
        ')|carpaccio de (?:' +
        fishNames +
        '))\\b|' +
        attached(fishNames, undercooked).source
    ),
    status: 'avoid',
    title: 'Pescado o marisco crudo',
    detail: 'Evita el pescado y los moluscos crudos.',
    question: '¿Tienen una preparación completamente cocinada?',
  },
  {
    id: 'raw-preparation',
    match: /\b(tartar|carpaccio)\b/,
    status: 'check',
    title: 'Preparación habitualmente cruda',
    detail:
      'Confirma los ingredientes. Evita las versiones con carne o pescado crudos; las vegetales requieren una higiene adecuada.',
    question: '¿De qué está hecho y cómo se prepara?',
  },
  {
    id: 'game',
    match: /\b(carne de caza(?: silvestre)?|jabali|venado|ciervo|caza silvestre)\b/,
    status: 'avoid',
    title: 'Carne de caza silvestre',
    detail: 'AESAN recomienda evitar la carne de animales de caza silvestre durante el embarazo.',
    question: '¿Puedes elegir otra carne?',
  },
  {
    id: 'sushi',
    match: /\bsushi\b/,
    status: 'check',
    title: 'Comprueba el relleno del sushi',
    detail:
      'Si lleva pescado crudo, evítalo. Confirma la higiene, la cocción y la ausencia de contacto con pescado crudo.',
    question: '¿El relleno está cocinado y se prepara por separado?',
  },
  {
    id: 'smoked',
    match: new RegExp(
      '\\b(?:boquerones en vinagre|salazones|mojama)\\b|' +
        attached(fishNames, '(?:ahumad[oa]s?|marinad[oa]s?)').source
    ),
    status: 'avoid',
    title: 'Pescado ahumado, marinado o curado',
    detail:
      'Evita el pescado ahumado refrigerado o marinado sin cocinar. En los curados confirma la preparación.',
    question: '¿Está completamente cocinado o tiene una alternativa?',
  },
  {
    id: 'cured',
    match:
      /\b(jamon (?:serrano|iberico|curado|de bellota)|chorizo|fuet|salchichon|salami|lomo embuchado|cana de lomo|cecina|sobrasada|chistorra|txistorra|espetec|salame)\b/,
    status: 'avoid',
    title: 'Curado cárnico',
    detail:
      'Sin inmunidad a toxoplasma confirmada, evita los curados crudos. Si se cocinan suficientemente (más de 70 °C durante dos minutos en el centro), la valoración cambia.',
    question: '¿Se cocina completamente, también en el centro?',
  },
  {
    id: 'ham',
    match: /\bjamon\b/,
    unless: /\bjamon (?:serrano|iberico|curado|de bellota)\b/,
    status: 'check',
    title: 'Tipo y preparación del jamón',
    detail: 'Confirma si es curado, loncheado o un ingrediente completamente cocinado.',
    question: '¿Qué tipo de jamón es? ¿Se cocina por completo?',
  },
  {
    id: 'sliced',
    match:
      /\b(fiambre|mortadela|jamon york|jamon cocido loncheado|pavo loncheado|queso loncheado|queso rallado)\b/,
    status: 'avoid',
    title: 'Producto loncheado o rallado industrial',
    detail:
      'AESAN recomienda evitar productos cárnicos loncheados y queso industrial loncheado o rallado.',
    question: '¿Se trata de un producto industrial loncheado/rallado?',
  },
  {
    id: 'unpasteurized',
    match:
      /\b(leche cruda|leche no pasteurizada|queso de leche cruda|queso(?: fresco| blando| de cabra)? no pasteurizado|sin pasteurizar)\b/,
    status: 'avoid',
    title: 'Lácteo no pasteurizado',
    detail: 'Evita la leche cruda; en quesos frescos y blandos confirma la pasteurización.',
    question: '¿Hay una alternativa pasteurizada?',
  },
  {
    id: 'cheese',
    match: cheesePattern,
    unless: pasteurizedCheese,
    status: 'check',
    title: 'Tipo de queso y pasteurización',
    detail: 'Comprueba el tratamiento de la leche, presentación, conservación y retira la corteza.',
    question: '¿Es de leche pasteurizada? ¿Se sirve sin corteza?',
  },
  {
    id: 'cheese-safe',
    match: pasteurizedCheese,
    status: 'ok',
    title: 'Queso con pasteurización indicada',
    detail:
      'Apto si la leche está pasteurizada, se conserva correctamente y se retira la corteza. Evita las presentaciones industriales loncheadas o ralladas.',
    question: '¿Confirman que es de leche pasteurizada y se sirve sin corteza?',
  },
  {
    id: 'dairy-safe',
    match:
      /\b(leche (?:uht|pasteurizada|esterilizada|en polvo)|(?:yogur(?:es)?|yogurts?|nata) (?:pasteurizad[oa]|de leche pasteurizada))\b/,
    status: 'ok',
    title: 'Lácteo tratado térmicamente',
    detail:
      'Apto si ha recibido el tratamiento indicado y se mantiene la conservación correcta. Comprueba el envase real.',
  },
  {
    id: 'dairy',
    match: /\b(leche|yogur(?:es)?|yogurts?|nata|kefir)\b/,
    unless:
      /\b(leche cruda|leche no pasteurizada|leche en polvo|leche uht|leche pasteurizada|leche esterilizada|leche de (soja|almendra|avena)|(?:yogur(?:es)?|yogurts?|nata) (?:pasteurizad[oa]|de leche pasteurizada))\b/,
    status: 'check',
    title: 'Tratamiento de los lácteos',
    detail:
      'Comprueba que los lácteos se han pasteurizado o esterilizado y respeta su conservación.',
    question: '¿Son pasteurizados o UHT?',
  },
  {
    id: 'raw-egg',
    match:
      /\b(huevo crudo|huevos crudos|yema liquida|yema cruda|merengue crudo|huevos? poco (?:hechos?|cuajados?)|tortilla poco (?:hecha|cuajada)|tortilla sin cuajar|tortilla cruda)\b/,
    status: 'avoid',
    title: 'Huevo crudo',
    detail: 'Evita huevos crudos o insuficientemente cocinados.',
    question: '¿Puede servirse completamente cocinado?',
  },
  {
    id: 'egg-sauce',
    match: /\b(mayonesa|mahonesa|alioli|salsa cesar|tiramisu|mousse|merengue|helado casero)\b/,
    unless: pasteurizedSauce,
    status: 'check',
    title: 'Posible huevo crudo',
    detail:
      'Comprueba el uso de huevo pasteurizado, la cocción y la conservación; algunos postres también llevan alcohol.',
    question: '¿Está elaborado con huevo pasteurizado y sin alcohol?',
  },
  {
    id: 'egg',
    match: /\b(huevos?|tortilla)\b/,
    unless:
      /\b(huevo cocido|huevo duro|huevos cocidos|huevos? (?:liquidos? )?pasteurizad[oa]s?|huevo en polvo|tortilla (?:bien )?cuajada)\b/,
    status: 'check',
    title: 'Cocción del huevo',
    detail:
      'Confirma que está completamente cocinado o que se emplea huevo pasteurizado cuando corresponde.',
    question: '¿La clara y la yema están bien hechas?',
  },
  {
    id: 'pasteurized-sauce',
    match: pasteurizedSauce,
    status: 'ok',
    title: 'Salsa con huevo pasteurizado',
    detail:
      'Apta si está elaborada con huevo pasteurizado y se ha mantenido refrigerada según corresponda. Confirma los demás ingredientes.',
    question: '¿Se prepara con huevo pasteurizado y se conserva correctamente?',
  },
  {
    id: 'egg-cooked',
    productCheck: true,
    match: /\b(huevo cocido|huevo duro|huevos cocidos|tortilla (?:bien )?cuajada)\b/,
    status: 'ok',
    title: 'Huevo: apto completamente cuajado',
    detail: 'Apto si clara y yema están completamente cuajadas y se conserva correctamente.',
    question: '¿Está totalmente cuajado?',
  },
  {
    id: 'sprouts',
    match: /\b(brotes crudos|germinados|brotes de soja|alfalfa cruda)\b/,
    status: 'avoid',
    title: 'Germinados crudos',
    detail: 'Evita los brotes crudos.',
    question: '¿Se pueden retirar o servir completamente cocinados?',
  },
  {
    id: 'produce',
    match:
      /\b(ensaladas?|lechuga|rucula|canónigos|canonigos|hojas crudas|verduras? crudas?|hortalizas? crudas?|tomate fresco|fruta cortada|espinaca cruda)\b/,
    status: 'check',
    title: 'Verduras y frutas crudas',
    detail:
      'La higiene de los vegetales crudos importa. Si no se puede confirmar su lavado y desinfección, elige una opción cocinada.',
    question: '¿Se han lavado y desinfectado correctamente?',
  },
  {
    id: 'tomato',
    match: /\btomate\b/,
    unless:
      /\b(confitura de tomate|mermelada de tomate|tomate frito|tomate cocinado|tomate asado|salsa de tomate|tomate en conserva)\b/,
    status: 'check',
    title: 'Preparación del tomate',
    detail: 'Comprueba si se sirve crudo y, en tal caso, su higiene.',
    question: '¿El tomate está cocinado o correctamente lavado?',
  },
  {
    id: 'tomato-cooked',
    match:
      /\b(confitura de tomate|mermelada de tomate|tomate frito|tomate cocinado|tomate asado|salsa de tomate|tomate en conserva)\b/,
    status: 'ok',
    title: 'Tomate preparado',
    detail:
      'Apto si está correctamente cocinado o conservado y no se añaden ingredientes de riesgo.',
  },
  {
    id: 'liver',
    match: /\b(higado|aceite de higado de bacalao)\b/,
    status: 'avoid',
    title: 'Hígado y derivados',
    detail:
      'Evita el hígado y productos derivados por el elevado contenido de vitamina A preformada.',
    source: 'nhs',
  },
  {
    id: 'licorice-root',
    match: /\b(raiz de regaliz|regaliz de raiz|regaliz puro|infusion de regaliz)\b/,
    status: 'avoid',
    title: 'Raíz de regaliz',
    detail: 'El NHS aconseja evitar la raíz de regaliz durante el embarazo.',
    source: 'nhs',
  },
  {
    id: 'pate-refrigerated',
    match: /\b(pate|foie) (?:fresco|refrigerado)\b/,
    status: 'avoid',
    title: 'Paté refrigerado',
    detail: 'Evita los patés refrigerados durante el embarazo.',
  },
  {
    id: 'pate',
    match: /\b(pate|foie)\b/,
    status: 'check',
    title: 'Paté o foie',
    detail: 'Evita patés refrigerados; confirma la presentación y consulta si contiene hígado.',
    question: '¿Es refrigerado o conserva esterilizada?',
  },
  {
    id: 'packed',
    match: /\b(sandwich envasado|ensalada envasada|bocadillo envasado)\b/,
    status: 'avoid',
    title: 'Preparado envasado listo para comer',
    detail: 'AESAN aconseja evitar estas preparaciones con vegetales, huevos, carnes o pescado.',
  },
  {
    id: 'meat',
    match: new RegExp('\\b(?:' + meatNames + ')\\b'),
    status: 'ok',
    productCheck: true,
    title: 'Carne: apta bien hecha',
    detail: cooking + ' Confirma las salsas y guarniciones si no aparecen en la descripción.',
    question: '¿Me lo pueden servir completamente hecho, incluso en el centro?',
  },
  {
    id: 'fish',
    match: new RegExp('\\b(?:' + safeFishNames + ')\\b'),
    status: 'ok',
    productCheck: true,
    title: 'Pescado o marisco: apto bien cocinado',
    detail:
      cooking +
      ' Varía las especies de mercurio bajo y medio según AESAN. Confirma otros ingredientes y salsas.',
    source: 'mercury',
    question: '¿Está completamente cocinado?',
  },
  {
    id: 'fish-unknown',
    match: /\b(pescado|atun|bonito|marisco)\b/,
    status: 'check',
    title: 'Especie de pescado o marisco por confirmar',
    detail:
      'Confirma qué especie es y su preparación. Evita las cuatro especies de alto contenido en mercurio y las preparaciones crudas.',
    source: 'mercury',
    question: '¿Qué especie lleva y está completamente cocinada?',
  },
  {
    id: 'bivalve',
    match: /\b(mejillones?|almejas?|ostras?|berberechos?|navajas?)\b/,
    unless:
      /\b(?:mejillones?|almejas?|ostras?|berberechos?|navajas?) (?:al vapor|(?:bien )?cocinad[oa]s?|(?:bien )?cocid[oa]s?)\b/,
    status: 'check',
    title: 'Cocción de moluscos',
    detail: 'Confirma la cocción completa; evita los moluscos crudos.',
    question: '¿Están totalmente cocinados?',
  },
  {
    id: 'bivalve-cooked',
    match:
      /\b(?:mejillones?|almejas?|ostras?|berberechos?|navajas?) (?:al vapor|(?:bien )?cocinad[oa]s?|(?:bien )?cocid[oa]s?)\b/,
    status: 'ok',
    productCheck: true,
    title: 'Moluscos: aptos bien cocinados',
    detail: cooking,
    question: '¿Están completamente cocinados?',
  },
  {
    id: 'caffeine',
    match: /\b(cafe|cafeina|te negro|te verde|mate|cola|bebida de cola)\b/,
    status: 'check',
    title: 'Cafeína',
    detail:
      'Ten en cuenta la cafeína del conjunto de alimentos y bebidas; consulta tus pautas individuales.',
  },
  {
    id: 'energy',
    match: /\b(bebida energetica|bebidas energeticas|red bull|monster energy)\b/,
    status: 'avoid',
    title: 'Bebida energética',
    detail: 'AESAN recomienda evitar las bebidas energéticas.',
  },
  {
    id: 'juice',
    match: /\b(zumo|jugo)\b/,
    unless: /\b(zumo pasteurizado|zumo recien exprimido)\b/,
    status: 'check',
    title: 'Preparación del zumo',
    detail: 'Verifica pasteurización si está envasado, o que esté recién exprimido higiénicamente.',
    question: '¿Es pasteurizado o recién exprimido?',
  },
  {
    id: 'juice-safe',
    match: /\b(zumo pasteurizado|zumo recien exprimido)\b/,
    status: 'ok',
    title: 'Zumo pasteurizado o recién exprimido',
    detail:
      'Apto si está pasteurizado o recién exprimido con higiene adecuada y se conserva correctamente.',
  },
  {
    id: 'herbs',
    match: /\b(infusion|cantueso|manzanilla|melisa|tila|suplemento)\b/,
    status: 'unknown',
    title: 'Seguridad de la planta o suplemento',
    detail:
      'No puede valorarse sin identificar la sustancia y consultar a un profesional sanitario.',
  },
  {
    id: 'frozen',
    match: /\b(frutas congeladas|verduras congeladas|espinacas congeladas)\b/,
    status: 'check',
    title: 'Instrucciones de cocción',
    detail: 'Si el envase indica cocinar antes de consumir, no las consumas directamente.',
  },
];
const compiledRules = rules.map((rule) => ({
  ...rule,
  unlessGlobal: rule.unless ? new RegExp(rule.unless.source, 'g') : undefined,
}));
const allergyMap: Partial<Record<Condition, { tags: string[]; words: RegExp }>> = {
  milk: {
    tags: ['milk'],
    words: milkPattern,
  },
  gluten: {
    tags: ['gluten', 'wheat', 'barley', 'rye', 'oats', 'spelt', 'kamut'],
    words:
      /\b(trigo|cebada|centeno|espelta|gluten|avena|pan|pasta|harina de trigo|fideos|galletas|croquetas)\b/,
  },
  fish: {
    tags: ['fish'],
    words:
      /\b(pescado|atun|bonito|salmon|merluza|bacalao|anchoas?|boquerones?|dorada|lubina|rape|sardinas?)\b/,
  },
  shellfish: {
    tags: ['crustaceans', 'molluscs'],
    words:
      /\b(marisco|gambas?|camarones?|langostinos?|cangrejo|mejillones?|almejas?|ostras?|pulpo|calamar|sepia|berberechos?|langosta|cigalas?)\b/,
  },
  nuts: {
    tags: ['nuts'],
    words:
      /\b(frutos secos|almendras?|avellanas?|nueces|nuez|pistachos?|anacardos?|pacanas?|macadamia)\b/,
  },
  peanuts: { tags: ['peanuts'], words: /\b(cacahuetes?|mani)\b/ },
  egg: { tags: ['eggs'], words: /\b(huevos?|albumina|ovoproducto|mayonesa|tortilla)\b/ },
  soy: { tags: ['soybeans'], words: /\b(soja|soya|tofu|lecitina de soja)\b/ },
  sesame: { tags: ['sesame-seeds'], words: /\b(sesamo|tahini|ajonjoli)\b/ },
  celery: { tags: ['celery'], words: /\b(apio)\b/ },
  mustard: { tags: ['mustard'], words: /\b(mostaza)\b/ },
  lupin: { tags: ['lupin'], words: /\b(altramuces?|altramuz)\b/ },
  sulphites: {
    tags: ['sulphur-dioxide-and-sulphites', 'sulphites'],
    words: /\b(sulfitos|sulfito|dioxido de azufre|e22[0-8])\b/,
  },
};
const allergyLabels: Partial<Record<Condition, string>> = {
  milk: 'leche',
  gluten: 'gluten',
  fish: 'pescado',
  shellfish: 'marisco',
  nuts: 'frutos secos',
  peanuts: 'cacahuete',
  egg: 'huevo',
  soy: 'soja',
  sesame: 'sésamo',
  celery: 'apio',
  mustard: 'mostaza',
  lupin: 'altramuz',
  sulphites: 'sulfitos',
};
function sourceFinding(food: Food): Finding {
  return {
    id: 'food',
    status: food.status,
    title: food.name,
    detail: food.detail,
    question: food.question,
    source: food.source,
    matched: food.name,
  };
}
const exactFood = findReviewedFood;
export function overall(findings: Finding[]): Status {
  return ORDER.find((s) => findings.some((f) => f.status === s)) || 'unknown';
}
function splitTraceIngredients(text: string) {
  const marker =
    /\b(?:puede(?:n)? contener(?: trazas de)?|trazas de|may contain(?: traces of)?)\b/i.exec(text);
  return marker
    ? {
        ingredients: text.slice(0, marker.index),
        traces: text.slice(marker.index + marker[0].length),
      }
    : { ingredients: text, traces: '' };
}
function allergyFindings(text: string, profile: Profile, product?: Product, declaredAllergens: readonly string[] = []): Finding[] {
  const t = normalize(text);
  const out: Finding[] = [];
  for (const cond of profile.conditions) {
    const a = allergyMap[cond];
    if (a) {
      const label = allergyLabels[cond] || cond;
      const tagged =
        [...(product?.allergens || []), ...declaredAllergens].some((x) => a.tags.includes(x.replace(/^en:/, '')));
      const trace =
        product?.traces.some((x) => a.tags.includes(x.replace(/^en:/, ''))) ||
        false ||
        (product
          ? a.words.test(normalize(splitTraceIngredients(product.ingredients).traces))
          : false);
      const m = t.match(a.words);
      const negated = m && new RegExp('(?:sin|libre de) ' + m[0] + '\\b').test(t);
      const verified = tagged;
      const lactoseDeclared = cond === 'milk' && declaredAllergens.includes('lactose');
      out.push({
        id: 'allergy-' + cond,
        status: verified || trace ? 'avoid' : 'check',
        title: verified
          ? 'Contiene ' + label
          : trace
            ? 'Posibles trazas de ' + label
            : lactoseDeclared ? 'Lactosa declarada: comprueba la proteína láctea'
            : m && !negated
              ? 'Posible presencia de ' + label
              : 'Comprueba ' + label,
        detail:
          verified || trace
            ? (declaredAllergens.length ? 'La carta del restaurante declara este alérgeno. No lo consumas si no es compatible con tu pauta médica.' : 'Según el etiquetado registrado, existe presencia o riesgo de contacto. No lo consumas si no es compatible con tu pauta médica.')
            : 'El nombre o la ausencia de coincidencias no garantiza que esté libre del alérgeno. Confirma la etiqueta completa y la contaminación cruzada con el fabricante o personal.',
        matched: verified || trace ? label : m?.[0],
        source: 'allergens',
        question: '¿Puedes confirmar ingredientes, trazas y contaminación cruzada?',
      });
    }
    if (cond === 'lactose') {
      const dairy = dairyEvidence(t);
      const free = /\b(sin lactosa|0 lactosa)\b/.test(t);
      const tagged = !!product?.allergens.some((x) => x.replace(/^en:/, '') === 'milk');
      const declared = declaredAllergens.includes('lactose');
      const possible = !!(dairy.match || dairy.recipe || tagged || declared || declaredAllergens.includes('milk'));
      if (possible || free) {
        const parmesanOnly = !!dairy.parmesan && !dairy.otherDairy && !dairy.recipe && !free && !declared;
        out.push({
          id: 'lactose',
          status: 'check',
          title: declared ? 'Lactosa declarada en la carta' : parmesanOnly ? 'Parmesano: lactosa generalmente muy baja' : free ? 'Sin lactosa declarado: verifica ingredientes' : 'Lácteos por comprobar',
          detail: declared ? 'El restaurante indica lactosa. Confirma los ingredientes, la cantidad y tu tolerancia individual.' : parmesanOnly
            ? 'El Parmigiano Reggiano DOP es naturalmente exento de lactosa. Confirma el tipo exacto de queso y otros lácteos añadidos al plato.'
            : free
            ? 'Comprueba que la declaración se aplica a todo el producto o plato. Sin lactosa no equivale a ausencia de proteína láctea.'
            : 'Puede contener lactosa; verifica los ingredientes, la cantidad y tu tolerancia individual.',
          matched: declared ? 'lactosa' : dairy.parmesan || dairy.match || dairy.recipe,
          source: parmesanOnly ? 'parmigiano' : 'lactose',
          question: parmesanOnly ? '¿Es Parmigiano Reggiano DOP? ¿Lleva otros lácteos?' : '¿Contiene lactosa o se ha añadido algún lácteo?',
        });
      } else {
        out.push({
          id: 'lactose',
          status: 'ok',
          title: 'Sin indicios de lácteos',
          detail: 'No se han identificado lácteos en la información disponible. No garantiza su ausencia; confirma ingredientes añadidos y sigue tu tolerancia individual.',
          source: 'lactose',
          question: '¿Se ha añadido algún lácteo?',
        });
      }
    }
    if (cond === 'fructose')
      out.push({
        id: 'fructose',
        status: 'check',
        title: 'Malabsorción de fructosa',
        detail:
          'La tolerancia depende de cantidades y del conjunto de ingredientes; revisa tu pauta clínica, no excluyas alimentos automáticamente.',
        source: 'allergens',
      });
    if (cond === 'gestational')
      out.push({
        id: 'gestational',
        status: 'check',
        title: 'Diabetes gestacional',
        detail:
          'No se puede determinar la adecuación glucémica únicamente por los ingredientes. Ten en cuenta las raciones, hidratos y las indicaciones de tu equipo sanitario.',
        source: 'aesan',
      });
  }
  return out;
}
function oneEditAway(a: string, b: string) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) {
    const diffs = [...a].map((c, i) => (c !== b[i] ? i : -1)).filter((i) => i >= 0);
    return (
      diffs.length === 1 ||
      (diffs.length === 2 &&
        diffs[1] === diffs[0] + 1 &&
        a[diffs[0]] === b[diffs[1]] &&
        a[diffs[1]] === b[diffs[0]])
    );
  }
  const short = a.length < b.length ? a : b,
    long = a.length < b.length ? b : a;
  for (let i = 0; i < long.length; i++)
    if (long.slice(0, i) + long.slice(i + 1) === short) return true;
  return false;
}
const preparationWords = [
  'ahumado',
  'ahumada',
  'ahumados',
  'ahumadas',
  'marinado',
  'marinada',
  'crudo',
  'cruda',
  'crudos',
  'crudas',
  'semicrudo',
  'semicruda',
  'tartar',
  'carpaccio',
];
export function analyze(
  text: string,
  profile: Profile,
  kind: 'food' | 'menu' | 'product' = 'food',
  product?: Product,
  declaredAllergens: readonly string[] = []
): Finding[] {
  const found: Finding[] = [];
  const exact = kind === 'food' ? exactFood(text) : undefined;
  if (exact) found.push(sourceFinding(exact));
  const allergyBody = [
    text,
    product?.ingredients || '',
    ...(product?.categories || []).map((x) => x.replace(/^en:/, '').replace(/-/g, ' ')),
  ].join('; ');
  const ingredientParts = splitTraceIngredients(product?.ingredients || '');
  const body = [text, ingredientParts.ingredients].join('; ');
  const spanishIngredients =
    product?.ingredientsLanguage === 'es' ||
    /\b(harina|azucar|huevo|mantequilla|aceite|leche|agua|sal)\b/.test(
      normalize(ingredientParts.ingredients)
    );
  const baked =
    kind === 'product' &&
    !!product?.ingredients &&
    spanishIngredients &&
    /\b(magdalenas?|bizcochos?|galletas?|pan tostado|tostadas|pan integral|bollos?|madeleines|biscuits)\b/.test(
      normalize([text, ...(product?.categories || [])].join(' '))
    ) &&
    !/\b(relleno|rellena|crema|crudo|sin hornear|masa cruda)\b/.test(normalize(text));
  // Separate independent clauses to avoid treating preparation of one ingredient as preparation of another.
  const clauses = body
    .replace(/(\d),(?=\d)/g, '$1.')
    .split(/[,;·\n]/)
    .map(normalize)
    .filter(Boolean);
  if (!exact || kind !== 'food') {
    for (const rule of compiledRules) {
      let match: { clause: string; m: RegExpMatchArray } | undefined;
      for (const clause of clauses) {
        const m = (rule.unlessGlobal ? clause.replace(rule.unlessGlobal, ' ') : clause).match(
          rule.match
        );
        if (m) {
          match = { clause, m };
          break;
        }
      }
      if (!match) continue;
      if (baked && rule.id === 'egg') continue;
      if (
        kind === 'product' &&
        rule.status === 'ok' &&
        !rule.productCheck &&
        !rule.match.test(normalize(text))
      )
        continue;
      // A clearly expressed preparation attached to the matched ingredient can soften a
      // curado warning to a question, never to an unconditional green result.
      if (
        rule.id === 'cured' &&
        clauses.every((clause) =>
          Array.from(clause.matchAll(new RegExp(rule.match.source, 'g'))).every((m) =>
            /^ (?:bien )?(?:cocinad[oa]s?|cocid[oa]s?|hornead[oa]s?|rehogad[oa]s?)\b/.test(
              clause.slice(m.index! + m[0].length)
            )
          )
        )
      ) {
        found.push({
          id: rule.id,
          status: 'check',
          title: 'Curado con cocción indicada',
          detail:
            'El plato indica cocción del curado. Comprueba que se alcanzó más de 70 °C durante dos minutos en todo el centro.',
          question: '¿Está completamente cocinado y no añadido después?',
          source: 'aesan',
          matched: match.m[0],
        });
      } else if (rule.productCheck && kind === 'product') {
        found.push({
          id: rule.id,
          status: 'check',
          title: 'Comprueba preparación y conservación',
          detail:
            rule.detail +
            ' En productos envasados, confirma si requiere cocción o recalentado y no asumas que es seguro listo para comer.',
          question: '¿El envase indica cómo cocinarlo o recalentarlo?',
          source: rule.source || 'aesan',
          matched: match.m[0],
        });
      } else
        found.push({
          id: rule.id,
          status: rule.status,
          title: rule.title,
          detail: rule.detail,
          question: rule.question,
          source: rule.source || 'aesan',
          matched: match.m[0],
        });
    }
    if (kind === 'menu') {
      const named = exactFood(text);
      if (named && named.status !== 'ok' && !found.some((f) => f.status === named.status))
        found.push(sourceFinding(named));
    }
    if (kind !== 'product' && /\bcroquetas?\b/.test(normalize(text))) {
      const namedFilling = found.some(
        (f) => ['meat', 'fish', 'bivalve-cooked'].includes(f.id) && f.status === 'ok'
      );
      found.push({
        id: 'croquettes',
        status: namedFilling ? 'ok' : 'check',
        title: 'Croquetas: relleno y cocción',
        detail:
          'Pídelas recién hechas, bien calientes y cocinadas también en el centro. Comprueba si hay ingredientes de riesgo en el relleno o añadidos después.',
        question: '¿Están recién hechas y qué lleva el relleno?',
        source: 'aesan',
      });
    }
    if (!found.length) {
      const simple = exactFood(text);
      const ingredientText = normalize(ingredientParts.ingredients);
      const ingredientContext =
        kind === 'product' && ingredientText ? catalogContext(ingredientText) : undefined;
      const ingredientFood =
        kind === 'product' && ingredientText
          ? exactFood(ingredientText) ||
            (ingredientContext?.plainFresh ? ingredientContext.food : undefined)
          : undefined;
      const productSimple = ingredientFood?.status === 'ok' ? ingredientFood : undefined;
      const catalog = kind !== 'product' ? catalogContext(text) : undefined;
      if (catalog?.plainFresh) {
        found.push({
          ...sourceFinding(catalog.food),
          id: 'catalog-fresh',
          title: 'Variante de ' + catalog.food.name.toLowerCase(),
          detail:
            catalog.food.detail +
            ' Valoración por ser una variante fresca del alimento, no una revisión de una etiqueta comercial.',
        });
        if (kind === 'menu')
          found.push({
            id: 'menu-fresh',
            status: 'check',
            title: 'Higiene de la fruta en la carta',
            detail: 'Confirma que se ha lavado y preparado con higiene.',
            source: 'aesan',
            question: '¿Está bien lavada y pelada según corresponda?',
          });
      } else if (catalog) {
        const n = normalize(text),
          component = catalog.food;
        const dessert = /\b(?:sorbetes?|helados?|granizados?)\b/.test(n);
        const preserve = /\b(?:mermeladas?|confituras?|compotas?|siropes?|jarabes?)\b/.test(n);
        found.push({
          id: 'catalog-context',
          status: 'check',
          title: dessert
            ? 'Ingredientes y conservación del postre'
            : preserve
              ? 'Ingredientes y conservación del preparado'
              : 'Comprueba el alimento y su preparación',
          detail: dessert
            ? 'Confirma los ingredientes, la higiene de la fruta, la conservación y si contiene alcohol, huevo crudo o lácteos sin pasteurizar. El nombre no identifica la receta completa.'
            : preserve
              ? 'Comprueba la receta o etiqueta, los ingredientes añadidos y la conservación; el nombre no confirma la composición completa.'
              : 'El nombre incluye «' +
                component.name +
                '», pero no identifica todos los ingredientes ni cómo se prepara. ' +
                component.detail,
          matched: component.name,
          source: dessert || preserve ? 'aesan' : component.source,
          question: '¿Puedes confirmar los ingredientes y la preparación?',
        });
      } else if (baked)
        found.push({
          id: 'baked',
          status: 'ok',
          title: 'Producto de panadería o repostería horneado',
          detail:
            'Si es un producto horneado listo para comer, sin rellenos crudos ni ingredientes de riesgo añadidos posteriormente, puede ser compatible. Comprueba el envase real, la fecha y la conservación.',
          source: 'aesan',
          question: 'Confirma que es el producto horneado listo para consumir.',
        });
      else if (productSimple)
        found.push({
          ...sourceFinding(productSimple),
          detail:
            productSimple.detail +
            ' Contrasta la lista del envase y conserva la preparación adecuada.',
        });
      else if (simple && kind === 'menu' && simple.status === 'ok')
        found.push({
          ...sourceFinding(simple),
          detail: simple.detail + ' Confirma los ingredientes no indicados en la carta.',
        });
      else if (simple && kind === 'menu' && simple.status !== 'ok')
        found.push(sourceFinding(simple));
      else
        found.push({
          id: 'insufficient',
          status: 'unknown',
          title: 'No hay datos suficientes',
          detail:
            'No encontrar un riesgo explícito no demuestra que este alimento sea seguro. Hace falta confirmar ingredientes, higiene y preparación.',
          source: 'aesan',
          question: kind === 'menu' ? '¿Qué ingredientes lleva y cómo se prepara?' : undefined,
        });
    }
  }
  // The search index never silently substitutes a food. When an otherwise green
  // meat/fish dish has an apparent misspelling of a risk modifier, request review.
  if (
    found.some((f) => ['meat', 'fish', 'bivalve-cooked'].includes(f.id) && f.status === 'ok') &&
    !found.some((f) => f.status === 'avoid')
  ) {
    const suspect = normalize(text)
      .split(' ')
      .find(
        (w) =>
          w.length >= 4 &&
          !preparationWords.includes(w) &&
          preparationWords.some((r) => oneEditAway(w, r))
      );
    if (suspect)
      found.push({
        id: 'unclear-preparation',
        status: 'check',
        title: 'Preparación poco clara',
        detail:
          'El texto contiene un término parecido a una preparación de riesgo. Revisa la lectura o escritura; no se ha sustituido automáticamente.',
        matched: suspect,
        question: '¿Está completamente cocinado y no es una preparación cruda, ahumada o marinada?',
        source: 'aesan',
      });
  }
  if (
    !exact &&
    kind !== 'product' &&
    /\b(?:especial de la casa|plato del dia|sorpresa del chef)\b/.test(normalize(text))
  )
    found.push({
      id: 'unclear-dish',
      status: 'unknown',
      title: 'Receta sin identificar',
      detail: 'El nombre no identifica todos los ingredientes ni la preparación.',
      question: '¿Qué ingredientes lleva y cómo se prepara?',
      source: 'aesan',
    });
  if (
    kind === 'product' &&
    /\b(?:sandwich(?:es)?|bocadillos?)\b/.test(normalize(text)) &&
    !/\b(?:helado|galletas?|chocolate)\b/.test(normalize(text)) &&
    !found.some((f) => f.id === 'packed')
  )
    found.push({
      id: 'packed',
      status: 'avoid',
      title: 'Sándwich envasado',
      detail:
        'AESAN recomienda evitar los sándwiches envasados listos para consumir con vegetales, huevos, carnes o pescado. Verifica el tipo de producto y el envase real.',
      source: 'aesan',
    });
  if (
    kind === 'food' &&
    !exact &&
    isCatalogOnly(text) &&
    found.some((f) => f.status === 'unknown')
  ) {
    found.push({
      id: 'catalog-only',
      status: 'unknown',
      title: 'Nombre en el catálogo, sin ficha específica',
      detail:
        'Open Food Facts aporta el nombre, no una valoración de su seguridad durante el embarazo. Comprueba los avisos concretos, los ingredientes y la preparación; no se puede certificar que sea apto.',
      source: 'off-taxonomy',
    });
  }
  if (product?.ingredientsLanguage && product.ingredientsLanguage !== 'es')
    found.push({
      id: 'language',
      status: 'unknown',
      title:
        product.ingredientsLanguage === 'unknown'
          ? 'Idioma de los ingredientes no confirmado'
          : 'Ingredientes en otro idioma',
      detail:
        'Parte del análisis utiliza reglas en español. Revisa la etiqueta en español antes de decidir.',
      source: 'off',
    });
  if (product?.searchComplete === false)
    found.push({
      id: 'partial-search',
      status: 'unknown',
      title: 'Etiqueta parcial en el resultado',
      detail:
        'La búsqueda no incluye todos los campos de ingredientes, alérgenos o categorías. Abre el producto para intentar recuperar su ficha completa; verifica el envase real.',
      source: 'off',
    });
  if (product && !product.ingredients.trim())
    found.push({
      id: 'missing-ingredients',
      status: 'unknown',
      title: 'Falta la lista de ingredientes',
      detail:
        'El registro no contiene ingredientes legibles. Comprueba el envase antes de decidir.',
      source: 'off',
    });
  return [...found, ...allergyFindings(allergyBody, profile, product, declaredAllergens)];
}
