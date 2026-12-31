import { useMemo } from 'react';
import { ArrowRight, ChevronDown, CloudOff } from 'lucide-react';
import type { Profile } from '../../shared/domain';
import { Empty, StatusPill } from '../../shared/ui';
import { assessProduct } from '../food-safety';
import { ProductImage } from './ProductImage';
import type { ProductLookup } from './useProductLookup';

export function ProductSearchResults({
  lookup: state,
  term,
  profile,
}: {
  lookup: ProductLookup;
  term: string;
  profile: Profile;
}) {
  const { results, busy, cache, stale, lookupBusy, lookup, hasNextPage, loadMore } = state;
  const productRows = useMemo(
    () => results.map((product) => ({ product, assessment: assessProduct(product, profile) })),
    [results, profile]
  );
  return (
    <section className="search-results" aria-busy={busy}>
      <div className="section-header">
        <div>
          <h2>Resultados ({results.length})</h2>
          <p>Para «{term}»</p>
        </div>
        {cache && (
          <span className="muted small">
            <CloudOff size={16} /> {stale ? 'Datos antiguos' : 'Datos guardados'}
          </span>
        )}
      </div>
      {results.length === 0 ? (
        <Empty
          title="Sin productos encontrados"
          description="Prueba un nombre distinto o desactiva el filtro de España."
        />
      ) : (
        <div className="product-grid">
          {productRows.map(({ product: p, assessment }) => (
            <button
              className="product-card assessed-product"
              key={p.code}
              disabled={lookupBusy}
              onClick={() => void lookup(p.code, p)}
            >
              <ProductImage product={p} />
              <div>
                <strong>{p.name}</strong>
                <small>
                  {p.brand || 'Marca no indicada'} · {p.code}
                </small>
                <small className="assessment-reason">{assessment.reason}</small>
              </div>
              <div className="product-status">
                <StatusPill status={assessment.status} />
                <ArrowRight size={17} aria-hidden="true" />
              </div>
            </button>
          ))}
        </div>
      )}
      {hasNextPage && (
        <button className="secondary more" disabled={busy} onClick={loadMore}>
          Cargar más <ChevronDown size={17} />
        </button>
      )}
      <p className="small">
        Valoración según la etiqueta disponible. Confirma los datos del envase real.
        {stale ? ' Los datos guardados pueden estar desactualizados.' : ''}
      </p>
    </section>
  );
}
