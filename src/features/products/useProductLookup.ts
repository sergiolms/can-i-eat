import { useEffect, useMemo, useRef, useState } from 'react';
import { useInfiniteQuery, useQueryClient, isCancelledError } from '@tanstack/react-query';
import type { Product } from '../../shared/domain';
import { normalizeCode, normalizeProductSearch } from './api';
import { productKey, productOptions, searchKey, searchOptions, reconcileProduct } from './queries';

export function useProductLookup({
  visible,
  productScope,
  onProduct,
}: {
  visible: boolean;
  productScope: boolean;
  onProduct: (p: Product) => void;
}) {
  const [lookupBusy, setLookupBusy] = useState(false),
    [lookupError, setLookupError] = useState('');
  const [spain, setSpain] = useState(true),
    [submitted, setSubmitted] = useState<{ term: string; spain: boolean } | null>(null);
  const client = useQueryClient();
  const currentLookup = useRef<string | null>(null),
    lookupVersion = useRef(0),
    submittedRef = useRef<typeof submitted>(null);
  submittedRef.current = submitted;
  const remote = useInfiniteQuery({
    ...searchOptions(client, submitted?.term || '', submitted?.spain ?? spain),
    enabled: visible && productScope && !!submitted,
  });
  const pages = remote.data?.pages;
  const results = useMemo(
    () => [...new Map((pages || []).flatMap((p) => p.products).map((p) => [p.code, p])).values()],
    [pages]
  );
  const searched = !!submitted && !!pages,
    cache = !!pages?.some((p) => p.cached),
    stale = !!pages?.some((p) => p.stale);
  const busy = lookupBusy || (!!submitted && remote.isFetching);
  const error =
    lookupError ||
    (submitted && remote.isError
      ? remote.error instanceof Error
        ? remote.error.message
        : 'No se pudo buscar.'
      : '');
  function cancelLookup() {
    lookupVersion.current++;
    const value = currentLookup.current;
    currentLookup.current = null;
    if (value) void client.cancelQueries({ queryKey: productKey(value), exact: true });
    setLookupBusy(false);
  }
  function cancelSearch() {
    const last = submittedRef.current;
    if (last)
      void client.cancelQueries({ queryKey: searchKey(last.term, last.spain), exact: true });
  }
  useEffect(() => {
    if (!visible) {
      cancelLookup();
      cancelSearch();
    }
  }, [visible]);
  useEffect(
    () => () => {
      lookupVersion.current++;
      if (currentLookup.current)
        void client.cancelQueries({ queryKey: productKey(currentLookup.current), exact: true });
      const last = submittedRef.current;
      if (last)
        void client.cancelQueries({ queryKey: searchKey(last.term, last.spain), exact: true });
    },
    [client]
  );
  function reset() {
    cancelLookup();
    cancelSearch();
    submittedRef.current = null;
    setSubmitted(null);
    setLookupError('');
  }
  async function lookup(value: string, hit?: Product) {
    const key = normalizeCode(value);
    if (!key) {
      if (hit) {
        onProduct({ ...hit, searchComplete: false });
        return;
      }
      setLookupError('Introduce un código de 8, 12, 13 o 14 dígitos.');
      return;
    }
    if (currentLookup.current === key) return;
    cancelLookup();
    const version = ++lookupVersion.current;
    currentLookup.current = key;
    setLookupBusy(true);
    setLookupError('');
    try {
      const r = await client.fetchQuery(productOptions(key));
      if (version !== lookupVersion.current) return;
      if (!r.product) {
        if (hit) onProduct({ ...hit, cacheStale: true, searchComplete: false });
        else
          setLookupError(
            'No encontramos este producto. Comprueba el código o busca por nombre o marca.'
          );
        return;
      }
      reconcileProduct(client, r);
      onProduct({ ...r.product, cacheStale: r.stale });
    } catch (e) {
      if (version !== lookupVersion.current || isCancelledError(e)) return;
      if (hit) {
        onProduct({ ...hit, cacheStale: true });
        return;
      }
      setLookupError(e instanceof Error ? e.message : 'No se pudo consultar el producto.');
    } finally {
      if (version === lookupVersion.current) {
        currentLookup.current = null;
        setLookupBusy(false);
      }
    }
  }
  function search(term: string, region = spain) {
    const value = normalizeProductSearch(term);
    if (value.length < 2 || !/[\p{L}\p{N}]/u.test(value)) {
      setLookupError('Escribe al menos dos caracteres de un producto o marca.');
      return;
    }
    setLookupError('');
    if (submitted?.term === value && submitted.spain === region) {
      if (!remote.isFetching && (remote.isError || remote.isStale))
        void remote.refetch({ cancelRefetch: false });
      return;
    }
    cancelSearch();
    const next = { term: value, spain: region };
    submittedRef.current = next;
    setSubmitted(next);
  }

  return {
    spain,
    setSpain,
    submitted,
    lookupBusy,
    busy,
    error,
    setLookupError,
    lookup,
    search,
    reset,
    searched,
    cache,
    stale,
    results,
    hasNextPage: remote.hasNextPage,
    isFetchingNextPage: remote.isFetchingNextPage,
    loadMore: () => void remote.fetchNextPage({ cancelRefetch: false }),
  };
}
export type ProductLookup = ReturnType<typeof useProductLookup>;
