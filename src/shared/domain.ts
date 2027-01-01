export type Status = 'avoid' | 'check' | 'ok' | 'unknown';
export type SourceId =
  | 'aesan'
  | 'mercury'
  | 'allergens'
  | 'off'
  | 'nhs'
  | 'lactose'
  | 'parmigiano'
  | 'off-taxonomy'
  | 'nhs-honey'
  | 'toxins';
export const SOURCES: Record<SourceId, { title: string; url: string; description: string }> = {
  aesan: {
    title: 'AESAN · Alimentación durante el embarazo',
    url: 'https://portal-public.aesan.gob.es/dam/jcr%3Ab3f8b893-2bf3-4a39-a7f5-1603cee0b4f8/embarazadas.pdf',
    description: 'Guía de higiene y seguridad alimentaria, 2.ª edición (2024).',
  },
  mercury: {
    title: 'AESAN · Mercurio en el pescado',
    url: 'https://portal-public.aesan.gob.es/dam/AESAN/documentos/publicaciones/seguridad_alimentaria/RECOMENDACIONES_consumo_pescado_MERCURIO_AESAN_WEB.PDF',
    description: 'Recomendaciones de consumo por especie.',
  },
  allergens: {
    title: 'AESAN · Etiquetado y alérgenos',
    url: 'https://eletiquetadocuentamucho.aesan.gob.es/alergias.html',
    description: 'Información sobre sustancias que provocan alergias e intolerancias.',
  },
  nhs: {
    title: 'NHS · Alimentos durante el embarazo',
    url: 'https://www.nhs.uk/pregnancy/keeping-well/foods-to-avoid/',
    description: 'Guía complementaria sobre preparaciones, hígado y raíz de regaliz.',
  },
  'nhs-honey': {
    title: 'NHS · Preguntas de alimentación durante el embarazo',
    url: 'https://www.justonenorfolk.nhs.uk/media/4kua0cun/ew_healthy-pregnancy-for-web-24-july-2022-compressed.pdf#page=41',
    description: 'Guía complementaria sobre la miel.',
  },
  lactose: {
    title: 'NIDDK · Intolerancia a la lactosa',
    url: 'https://www.niddk.nih.gov/health-information/informacion-de-la-salud/enfermedades-digestivas/intolerancia-lactosa/alimentos-dietas-nutricion',
    description: 'Alimentos, etiquetado y tolerancia individual.',
  },
  parmigiano: {
    title: 'Consorcio Parmigiano Reggiano · Características nutricionales',
    url: 'https://www.parmigianoreggiano.com/es/producto-guia-caracteristicas-nutricionales',
    description: 'Ausencia natural de lactosa del Parmigiano Reggiano DOP; contiene proteínas de la leche.',
  },
  toxins: {
    title: 'OMS · Toxinas naturales en alimentos',
    url: 'https://www.who.int/news-room/fact-sheets/detail/natural-toxins-in-food',
    description: 'Riesgos naturales en alimentos como yuca y setas.',
  },
  'off-taxonomy': {
    title: 'Open Food Facts · Taxonomías de alimentos',
    url: 'https://github.com/openfoodfacts/openfoodfacts-server/tree/638a2d714b66a50944ca34ea9f9976476af9577d/taxonomies/food',
    description:
      '© Open Food Facts contributors · ODbL/DbCL. Vocabulario de ingredientes y categorías; no contiene valoraciones clínicas.',
  },
  off: {
    title: 'Open Food Facts',
    url: 'https://world.openfoodfacts.org/',
    description: 'Base colaborativa de productos; coteja siempre la etiqueta física. ODbL.',
  },
};
export const STATUS: Record<Status, { label: string; short: string; description: string }> = {
  avoid: { label: 'Mejor evitar', short: 'Evitar', description: 'Hay un riesgo identificado.' },
  check: {
    label: 'Comprueba antes',
    short: 'Comprobar',
    description: 'Necesitamos confirmar ingredientes o preparación.',
  },
  ok: {
    label: 'Apto con precauciones',
    short: 'Apto',
    description:
      'Puedes consumirlo si cumple las condiciones indicadas. Revisa los ingredientes y la preparación.',
  },
  unknown: {
    label: 'Información insuficiente',
    short: 'Sin datos',
    description: 'No es posible valorar la seguridad con lo que sabemos.',
  },
};
export const ORDER: Status[] = ['avoid', 'check', 'unknown', 'ok'];
export const CONDITIONS = [
  { id: 'gestational', label: 'Diabetes gestacional', icon: '🩸', group: 'Condición' },
  { id: 'lactose', label: 'Intolerancia a la lactosa', icon: '🥛', group: 'Intolerancia' },
  { id: 'gluten', label: 'Celiaquía / gluten', icon: '🌾', group: 'Condición' },
  { id: 'fish', label: 'Alergia al pescado', icon: '🐟', group: 'Alergia' },
  { id: 'shellfish', label: 'Alergia al marisco', icon: '🦐', group: 'Alergia' },
  { id: 'nuts', label: 'Alergia a frutos secos', icon: '🌰', group: 'Alergia' },
  { id: 'peanuts', label: 'Alergia al cacahuete', icon: '🥜', group: 'Alergia' },
  { id: 'egg', label: 'Alergia al huevo', icon: '🥚', group: 'Alergia' },
  { id: 'milk', label: 'Alergia a la leche', icon: '🥛', group: 'Alergia' },
  { id: 'fructose', label: 'Malabsorción de fructosa', icon: '🍎', group: 'Intolerancia' },
  { id: 'soy', label: 'Alergia a la soja', icon: '🫘', group: 'Alergia' },
  { id: 'sesame', label: 'Alergia al sésamo', icon: '🌱', group: 'Alergia' },
  { id: 'celery', label: 'Alergia al apio', icon: '🥬', group: 'Alergia' },
  { id: 'mustard', label: 'Alergia a la mostaza', icon: '🌻', group: 'Alergia' },
  { id: 'lupin', label: 'Alergia al altramuz', icon: '🫘', group: 'Alergia' },
  { id: 'sulphites', label: 'Sensibilidad a sulfitos', icon: '🍇', group: 'Sensibilidad' },
] as const;
export type Condition = (typeof CONDITIONS)[number]['id'];
export interface Profile {
  name: string;
  dueDate: string;
  trimester: 0 | 1 | 2 | 3;
  stageMode: 'manual' | 'date';
  conditions: Condition[];
}
export const DEFAULT_PROFILE: Profile = {
  name: '',
  dueDate: '',
  trimester: 0,
  stageMode: 'manual',
  conditions: [],
};
export type Finding = {
  id: string;
  status: Status;
  title: string;
  detail: string;
  question?: string;
  source: SourceId;
  matched?: string;
};
export type Product = {
  code: string;
  name: string;
  brand: string;
  ingredients: string;
  ingredientsLanguage?: string;
  allergens: string[];
  traces: string[];
  categories: string[];
  image: string;
  modified?: number;
  sugars?: number;
  carbohydrates?: number;
  quantity?: string;
  cacheStale?: boolean;
  searchComplete?: boolean;
};
export type MenuReading = { original?: string; alternative?: string; uncertain?: boolean; possibleIngredients?: string[]; category?: string; declaredAllergens?: string[] };
export type Entry = {
  id: string;
  kind: 'food' | 'product' | 'menu';
  name: string;
  product?: Product;
  lines?: string[];
  /** Menu provenance aligned with lines: OCR alternatives, possible ingredients and restaurant-declared data. */
  menuReadings?: (MenuReading | null)[];
  menuReadUncertain?: boolean;
  created: number;
};
export function normalize(t: string) {
  return t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim();
}
export function stage(profile: Profile, now = new Date()) {
  if (profile.stageMode === 'date' && profile.dueDate) {
    const due = Date.parse(profile.dueDate + 'T00:00:00Z');
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const days = 280 - Math.round((due - today) / 86400000);
    if (Number.isFinite(days) && days >= 0 && days <= 294)
      return {
        week: Math.floor(days / 7),
        day: days % 7,
        trimester: days < 98 ? 1 : days < 196 ? 2 : 3,
        label: `Semana ${Math.floor(days / 7)} + ${days % 7}`,
      };
  }
  return {
    week: null,
    day: null,
    trimester: profile.trimester,
    label: profile.trimester ? `${profile.trimester}.º trimestre` : 'Sin etapa definida',
  };
}
export function uid() {
  return (
    globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

const ALLERGEN_TRANSLATIONS: Record<string, string> = {
  milk: 'leche',
  lactose: 'lactosa',
  eggs: 'huevo',
  gluten: 'gluten',
  wheat: 'trigo',
  barley: 'cebada',
  rye: 'centeno',
  oats: 'avena',
  fish: 'pescado',
  crustaceans: 'crustáceos',
  molluscs: 'moluscos',
  nuts: 'frutos de cáscara',
  peanuts: 'cacahuetes',
  soybeans: 'soja',
  'sesame-seeds': 'sésamo',
  celery: 'apio',
  mustard: 'mostaza',
  lupin: 'altramuces',
  'sulphur-dioxide-and-sulphites': 'dióxido de azufre y sulfitos',
  sulphites: 'sulfitos',
};
export function allergenName(tag: string) {
  const id = tag.replace(/^en:/, '');
  return ALLERGEN_TRANSLATIONS[id] || id.replace(/-/g, ' ');
}
