import { useState } from 'react';
import { ArrowRight, BookOpen, Heart, History, Trash2, Utensils } from 'lucide-react';
import type { Entry } from '../../shared/domain';
import { Empty } from '../../shared/ui';
import { ProductImage } from '../products';
export function SavedPage({
  history,
  favorites,
  onOpen,
  onRemove,
  onClear,
}: {
  history: Entry[];
  favorites: Entry[];
  onOpen: (e: Entry) => void;
  onRemove: (e: Entry) => void;
  onClear: () => void;
}) {
  const [view, setView] = useState<'favorites' | 'history'>('favorites');
  const entries = view === 'favorites' ? favorites : history;
  return (
    <>
      <div className="page-heading">
        <h1>Guardados</h1>
      </div>
      <div className="saved-toolbar">
        <div className="segmented">
          <button
            aria-pressed={view === 'favorites'}
            className={view === 'favorites' ? 'active' : ''}
            onClick={() => setView('favorites')}
          >
            <Heart size={18} />
            Favoritos ({favorites.length})
          </button>
          <button
            aria-pressed={view === 'history'}
            className={view === 'history' ? 'active' : ''}
            onClick={() => setView('history')}
          >
            <History size={18} />
            Historial ({history.length})
          </button>
        </div>
        {view === 'history' && !!history.length && (
          <button className="text-button" onClick={onClear}>
            <Trash2 size={17} />
            Borrar historial
          </button>
        )}
      </div>
      {entries.length === 0 ? (
        <Empty
          icon={view === 'favorites' ? Heart : History}
          title={view === 'favorites' ? 'Todavía no tienes favoritos' : 'Tu historial está vacío'}
          description={
            view === 'favorites'
              ? 'Guarda una consulta desde sus resultados.'
              : 'Las consultas que realices se guardarán aquí.'
          }
        />
      ) : (
        <div className="entry-list">
          {entries.map((e) => (
            <article className="panel saved-row" key={e.id}>
              <button className="saved-main" onClick={() => onOpen(e)}>
                {e.product ? (
                  <ProductImage product={e.product} />
                ) : (
                  <span className="feature-icon">
                    {e.kind === 'menu' ? <Utensils /> : <BookOpen />}
                  </span>
                )}
                <div>
                  <strong>{e.name}</strong>
                  <small>
                    {e.kind === 'menu'
                      ? `${e.lines?.length || 0} platos`
                      : e.kind === 'product'
                        ? 'Producto'
                        : 'Alimento'}{' '}
                    · {new Date(e.created).toLocaleDateString('es-ES')}
                  </small>
                </div>
                <ArrowRight size={19} />
              </button>
              {view === 'favorites' && (
                <button
                  className="icon-quiet"
                  aria-label={'Quitar de favoritos: ' + e.name}
                  onClick={() => onRemove(e)}
                >
                  <Heart size={21} fill="currentColor" />
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </>
  );
}
