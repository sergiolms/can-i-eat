import type { Product } from '../../shared/domain';
import { matchScore } from '../../shared/lib/fuzzy';
// Remote search results are still fetched from OFF. Reorder only the returned page;
// don't discard useful provider matches that are not in the local vocabulary.
export function rankProducts(products: Product[], query: string) {
  return products
    .map((product, index) => ({
      product,
      index,
      score: Math.min(
        matchScore(query, product.name),
        matchScore(query, product.brand) + 1,
        matchScore(query, `${product.name} ${product.brand}`) + 2
      ),
    }))
    .sort((a, b) => (a.score === b.score ? 0 : a.score < b.score ? -1 : 1) || a.index - b.index)
    .map((x) => x.product);
}
