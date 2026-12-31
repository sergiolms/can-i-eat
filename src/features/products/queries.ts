import {
  type QueryClient,
  infiniteQueryOptions,
  queryOptions,
  type InfiniteData,
} from '@tanstack/react-query';
import {
  getProduct,
  normalizeCode,
  normalizeProductSearch,
  searchProducts,
  PRODUCT_TTL,
  SEARCH_TTL,
  type ProductResult,
  type SearchResult,
} from './api';

export const productKey = (code: string) =>
  ['off', 'product', normalizeCode(code) || code] as const;
export const searchKey = (term: string, spain: boolean) =>
  ['off', 'search', normalizeProductSearch(term), spain] as const;
// Use the original retrieval time rather than making an IDB hit fresh for a
// second full TTL. Short freshness for negative cache and stale fallback.
function remaining(updatedAt: number, fetchedAt: number, ttl: number) {
  return Math.max(0, ttl - (updatedAt - fetchedAt));
}
export function productOptions(code: string) {
  return queryOptions({
    queryKey: productKey(code),
    queryFn: ({ signal }) => getProduct(code, signal),
    staleTime: (q) => {
      const data = q.state.data;
      if (!data) return 0;
      return data.stale
        ? 30000
        : remaining(q.state.dataUpdatedAt, data.fetchedAt, data.product ? PRODUCT_TTL : 120000);
    },
  });
}
export function seedProducts(client: QueryClient, page: SearchResult) {
  if (page.stale) return;
  for (const product of page.products)
    if (product.searchComplete) {
      const key = productKey(product.code),
        existing = client.getQueryState<ProductResult>(key);
      if (
        existing?.fetchStatus === 'fetching' ||
        (existing?.data && existing.data.fetchedAt >= page.fetchedAt)
      )
        continue;
      client.setQueryData<ProductResult>(
        key,
        { product, cached: true, fetchedAt: page.fetchedAt },
        { updatedAt: page.fetchedAt }
      );
    }
}
export function searchOptions(client: QueryClient, term: string, spain: boolean) {
  return infiniteQueryOptions({
    queryKey: searchKey(term, spain),
    queryFn: async ({ pageParam, signal }) => {
      const page = await searchProducts(term, pageParam, spain, signal);
      signal.throwIfAborted();
      seedProducts(client, page);
      return page;
    },
    initialPageParam: 1,
    getNextPageParam: (last, _all, lastPage) => (last.more ? lastPage + 1 : undefined),
    staleTime: (q) => {
      const data = q.state.data as InfiniteData<SearchResult> | undefined;
      if (!data?.pages.length) return 0;
      if (data.pages.some((p) => p.stale)) return 30000;
      return remaining(
        q.state.dataUpdatedAt,
        Math.min(...data.pages.map((p) => p.fetchedAt)),
        SEARCH_TTL
      );
    },
  });
}

/** Reflect a successfully enriched barcode in every mounted/cached search page. */
export function reconcileProduct(client: QueryClient, result: ProductResult) {
  const product = result.product;
  if (!product || result.stale) return;
  // Do not change the page retrieval timestamp or refetch another page.
  for (const query of client.getQueryCache().findAll({ queryKey: ['off', 'search'] })) {
    const data = query.state.data as InfiniteData<SearchResult> | undefined;
    if (
      !data?.pages.some((page) =>
        page.products.some((p) => p.code === product.code && p !== product)
      )
    )
      continue;
    client.setQueryData<InfiniteData<SearchResult>>(
      query.queryKey,
      {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          products: page.products.map((p) => (p.code === product.code ? product : p)),
        })),
      },
      { updatedAt: query.state.dataUpdatedAt }
    );
  }
}
