import { normalize } from '../../shared/domain';
import { FOODS } from './foods';

// Shared vocabulary for pregnancy, milk protein and lactose. Only reviewed
// names and explicit culinary synonyms, not arbitrary catalogue resemblance.
const reviewedCheeses = FOODS.filter(f => f.category === 'Lácteos' && f.icon === '🧀')
  .flatMap(f => [f.name, ...f.aliases]).map(normalize)
  .filter(n => n !== 'azul' && n !== 'mahon' && n !== 'tetilla' && !n.includes('pasteuriz'));
const names = (values: string[]) => [...new Set(values)].sort((a,b) => b.length-a.length)
  .map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
export const cheeseNames = 'quesos?|' + names([...reviewedCheeses, 'parmesan', 'grana padano', 'pecorino', 'pecorino romano', 'comte', 'raclette', 'halloumi', 'taleggio', 'stilton']);
export const cheesePattern = new RegExp('\\b(?:' + cheeseNames + ')\\b');
export const milkPattern = new RegExp('\\b(?:' + cheeseNames + '|leche|lactosa|suero(?: de leche)?|lactosuero|caseina(?:tos?)?|yogur(?:es)?|yogurts?|kefir|mantequilla|nata|crema de leche|leche condensada|cuajada|buttermilk|milk|cheese|whey|cream|butter)\\b');
export const parmesanPattern = /\b(?:parmesano|parmesan|parmigiano(?: reggiano)?)\b/;
export const likelyDairy = /\b(?:bechamel|crema|helados?|croquetas?|salsas?|pizza|gratinad[oa]s?|pure|batidos?|fiambre|hamburguesas?|carbonara|alfredo|pesto|risotto|tiramisu)\b/;
export function dairyEvidence(t: string) {
  const match = t.match(milkPattern)?.[0];
  const parmesan = t.match(parmesanPattern)?.[0];
  const other = t.replace(/\b(?:queso )?(?:parmesano|parmesan|parmigiano(?: reggiano)?)\b/g, ' ');
  return { match, parmesan, otherDairy: milkPattern.test(other), recipe: t.match(likelyDairy)?.[0] };
}
