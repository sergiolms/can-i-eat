import { useMemo, useState } from 'react';
import { ChevronLeft, Heart, Info } from 'lucide-react';
import { ORDER, STATUS, type Entry, type Profile, type Status } from '../../shared/domain';
import { Empty, StatusPill, STATUS_ICONS } from '../../shared/ui';
import { ProductImage, ProductLabel } from '../products';
import { assessEntry } from './assessment-model';
import { FindCard } from './FindCard';
import { DishCard } from './DishCard';
import './ResultPage.css';
export function ResultPage({
  entry,
  profile,
  favorite,
  onSave,
  onBack,
}: {
  entry: Entry;
  profile: Profile;
  favorite: boolean;
  onSave: () => void;
  onBack: () => void;
}) {
  const [filter, setFilter] = useState<Status | 'all'>('all');
  const { dishes, findings, summary, counts, groups } = useMemo(
    () => assessEntry(entry, profile),
    [entry, profile]
  );
  const Icon = STATUS_ICONS[summary];
  const menuVerdict: Record<Status, string> = {
    avoid: 'Hay platos que conviene evitar',
    check: 'Hay platos que debes comprobar',
    unknown: 'Hay platos sin datos suficientes',
    ok: 'Aptos con precauciones',
  };
  return (
    <div className="result-page">
      <div className="result-top">
        <button className="text-button" onClick={onBack}>
          <ChevronLeft size={19} />
          Volver
        </button>
        <button
          className={'secondary save ' + (favorite ? 'saved' : '')}
          onClick={onSave}
          aria-pressed={favorite}
        >
          <Heart size={19} fill={favorite ? 'currentColor' : 'none'} />
          {favorite ? 'Guardado' : 'Guardar'}
        </button>
      </div>
      <section className="panel result-intro">
        {entry.product && <ProductImage product={entry.product} />}
        <div>
          <div className="eyebrow">
            {entry.kind === 'menu'
              ? 'Carta de restaurante'
              : entry.kind === 'product'
                ? 'Producto · Open Food Facts'
                : 'Guía de alimentos'}
          </div>
          <h1 tabIndex={-1}>{entry.name}</h1>
          {entry.product && (
            <p>
              {entry.product.brand || 'Marca no indicada'} · {entry.product.code}
            </p>
          )}
          {entry.kind === 'menu' && <p>{dishes.length} platos revisados con tus preferencias.</p>}
        </div>
      </section>
      <div className={'verdict ' + summary}>
        <Icon size={31} />
        <div>
          <h2>{entry.kind === 'menu' ? menuVerdict[summary] : STATUS[summary].label}</h2>
          <p>
            {entry.kind === 'menu'
              ? 'Verde: apto si cumple las precauciones indicadas. Confirma los detalles de cada plato con el personal.'
              : STATUS[summary].description}
          </p>
        </div>
      </div>
      {entry.kind === 'menu' ? (
        <>
          <div className="menu-distribution">
            <div
              className="distribution-bar"
              role="img"
              aria-label={ORDER.map((s) => counts[s] + ' ' + STATUS[s].short).join(', ')}
            >
              {ORDER.map(
                (s) => counts[s] > 0 && <span key={s} className={s} style={{ flex: counts[s] }} />
              )}
            </div>
            <div className="counts" role="group" aria-label="Filtrar platos por valoración">
              {(['all', ...ORDER] as const).map((s) => (
                <label key={s} className={'count ' + s + ' ' + (filter === s ? 'selected' : '')}>
                  <input
                    name="menu-verdict-filter"
                    type="radio"
                    checked={filter === s}
                    onChange={() => setFilter(s)}
                  />
                  <strong>{s === 'all' ? dishes.length : counts[s]}</strong>
                  <span>{s === 'all' ? 'Todos' : STATUS[s].short}</span>
                </label>
              ))}
            </div>
          </div>
          {ORDER.filter((s) => filter === 'all' || s === filter).map((s) => {
            const group = groups[s];
            return (
              group.length > 0 && (
                <section className="dish-group" key={s}>
                  <h2>
                    <StatusPill status={s} />
                    <span>
                      {group.length} {group.length === 1 ? 'plato' : 'platos'}
                    </span>
                  </h2>
                  {group.map((d) => (
                    <DishCard key={d.index} name={d.name} findings={d.findings} />
                  ))}
                </section>
              )
            );
          })}
          {filter !== 'all' && !counts[filter] && (
            <Empty
              title="No hay platos en esta categoría"
              description="Cambia el filtro para consultar el resto."
            />
          )}
        </>
      ) : (
        <div className="findings">
          {findings.map((f) => (
            <FindCard key={f.id} finding={f} />
          ))}
        </div>
      )}
      {entry.product && <ProductLabel product={entry.product} />}
      <div className="notice">
        <Info size={20} />
        <p>
          Orientación automática, no un diagnóstico ni una garantía de seguridad. Verifica
          ingredientes, conservación y preparación. Sigue el consejo de tu matrona, médico o
          profesional sanitario.
        </p>
      </div>
    </div>
  );
}
