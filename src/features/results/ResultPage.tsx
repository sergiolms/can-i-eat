import { useMemo, useState } from 'react';
import { ChevronLeft, Heart, Info, Sparkles, SlidersHorizontal } from 'lucide-react';
import { ORDER, STATUS, type Entry, type Profile, type Status } from '../../shared/domain';
import { Empty, StatusPill, STATUS_ICONS } from '../../shared/ui';
import { ProductImage, ProductLabel } from '../products';
import { assessEntry } from './assessment-model';
import { FindCard } from './FindCard';
import { DishCard } from './DishCard';
import { MenuEditor, useLocalInterpretation, type MenuInput } from '../menu';
import './ResultPage.css';
export function ResultPage({
  entry,
  profile,
  favorite,
  onSave,
  onBack,
  onEditMenu,
}: {
  entry: Entry;
  profile: Profile;
  favorite: boolean;
  onSave: () => void;
  onBack: () => void;
  onEditMenu: (menu: MenuInput) => void;
}) {
  const [filter, setFilter] = useState<Status | 'all'>('all');
  const [editing, setEditing] = useState(false);
  const [editIndex, setEditIndex] = useState<number>();
  const [aiOpen, setAiOpen] = useState(false);
  const ai = useLocalInterpretation((ingredients) => {
    const lines = entry.lines || [];
    const readings = lines.map((_, i) => {
      const reading = { ...entry.menuReadings?.[i], possibleIngredients: ingredients[i] || [] };
      return reading;
    });
    onEditMenu({ lines, readings, uncertain: entry.menuReadUncertain });
    setAiOpen(false);
  }, entry.id + JSON.stringify(entry.lines));
  const aiApplied = entry.menuReadings?.some(r => Array.isArray(r?.possibleIngredients));
  const { dishes, findings, summary, counts, groups } = useMemo(
    () => assessEntry(entry, profile),
    [entry, profile]
  );
  const Icon = STATUS_ICONS[summary];
  return (
    <div className={'result-page' + (entry.kind === 'menu' ? ' menu-result' : '')}>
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
          {entry.kind !== 'menu' && <div className="eyebrow">
            {entry.kind === 'product'
                ? 'Producto · Open Food Facts'
                : 'Guía de alimentos'}
          </div>}
          <h1 tabIndex={-1}>{entry.kind === 'menu' ? 'Tu carta' : entry.name}</h1>
          {entry.product && (
            <p>
              {entry.product.brand || 'Marca no indicada'} · {entry.product.code}
            </p>
          )}
          {entry.kind === 'menu' && <p>{dishes.length} {dishes.length === 1 ? 'plato' : 'platos'}</p>}
        </div>
      </section>
      {entry.kind !== 'menu' && <div className={'verdict ' + summary}>
        <Icon size={31} />
        <h2>{STATUS[summary].label}</h2>
      </div>}
      {entry.kind === 'menu' ? (
        <>
          <div className="menu-distribution">
            <div className="menu-edit-link">
              <button className="text-button" onClick={() => { setEditIndex(undefined); setEditing(true); }}><SlidersHorizontal size={17}/> Reajustar carta</button>
              {entry.menuReadUncertain && <span><Info size={14}/> Es posible que falte algún plato.</span>}
            </div>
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
          <div className="local-ai">
            <button type="button" className="text-button ai-toggle" aria-expanded={aiOpen} onClick={() => setAiOpen(v => !v)}><Sparkles size={17}/> {aiApplied ? 'IA local aplicada' : 'Interpretación con IA local'}</button>
            {!aiOpen && ai.message && <span className="sr-only" role="status">{ai.message}</span>}
            {aiOpen && <div className="ai-options">
              {!ai.progress && <><p>Busca ingredientes habituales no indicados. Descarga inicial de unos 125 MB, sin enviar la carta ni usar una API de pago.</p>
              <button type="button" className="secondary" onClick={() => ai.start(entry.lines || [])} disabled={!entry.lines?.length}>{aiApplied ? 'Volver a interpretar' : 'Interpretar carta'}</button></>}
              {ai.progress && <div role="status" className="ai-progress"><span>{ai.progress}</span><button type="button" className="text-button" onClick={ai.cancel}>Cancelar</button></div>}
              {ai.message && <p role="status">{ai.message}</p>}
            </div>}
          </div>
          {ORDER.filter((s) => filter === 'all' || s === filter).map((s) => {
            const group = groups[s];
            return (
              group.length > 0 && (
                <section className="dish-group" key={s}>
                  <h2>
                    <StatusPill status={s} />
                    {s === 'ok' && <small>con precauciones</small>}
                    <span>
                      {group.length}
                    </span>
                  </h2>
                  {group.map((d) => (
                    <DishCard key={d.index} name={d.name} findings={d.findings}
                      reading={entry.menuReadings?.[d.index]}
                      onEdit={() => { setEditIndex(d.index); setEditing(true); }} />
                  ))}
                </section>
              )
            );
          })}
          {filter !== 'all' && !counts[filter] && (
            <Empty
              title="No hay platos en esta categoría"
              description=""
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
      {entry.kind === 'menu' && editing && <MenuEditor
        focusIndex={editIndex}
        menu={{ lines: entry.lines || [], readings: entry.menuReadings, uncertain: entry.menuReadUncertain }}
        onClose={() => setEditing(false)}
        onSave={menu => { ai.cancel(); onEditMenu(menu); setFilter('all'); setEditing(false); }}
      />}
      {entry.product && <ProductLabel product={entry.product} />}
      <div className="notice">
        <Info size={20} />
        <p>
          {entry.kind === 'menu' ? 'Lectura orientativa. Confirma los ingredientes y la preparación; no sustituye el consejo sanitario.' : 'Información orientativa; no sustituye el consejo de tu profesional sanitario.'}
        </p>
      </div>
    </div>
  );
}
