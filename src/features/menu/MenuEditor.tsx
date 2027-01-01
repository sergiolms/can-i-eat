import { useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '../../shared/ui';
import type { MenuReading } from '../../shared/domain';
import { MAX_MENU_DISHES } from './parse';
import type { MenuInput } from './useMenuDraft';
import './MenuPage.css';

type Row = { id: number; name: string; initial: string; reading: MenuReading | null };
// Editing is explicit and transactional; untouched dishes retain OCR provenance.
export function MenuEditor({ menu, onClose, onSave, focusIndex }: {
  menu: MenuInput;
  focusIndex?: number;
  onClose: () => void;
  onSave: (menu: MenuInput) => void;
}) {
  const targeted = focusIndex !== undefined;
  const [rows, setRows] = useState<Row[]>(() =>
    (menu.lines.length ? menu.lines : ['']).map((name, id) => ({
      id, name, initial: name, reading: menu.readings?.[id] ?? null,
    })).filter(r => !targeted || r.id === focusIndex)
  );
  const sequence = useRef(rows.length);
  const last = useRef<HTMLInputElement | null>(null);
  function add() {
    const id = sequence.current++;
    setRows(old => [...old, { id, name: '', initial: '', reading: null }]);
    requestAnimationFrame(() => { last.current?.scrollIntoView({ block: 'nearest' }); last.current?.focus(); });
  }
  const valid = rows.filter(r => r.name.trim());
  function save() {
    if (!valid.length) return;
    const retainedDeclaration = (reading: MenuReading | null): MenuReading | null => {
      if (!reading?.declaredAllergens && !reading?.category) return null;
      const { declaredAllergens, category } = reading;
      return { ...(declaredAllergens ? { declaredAllergens } : {}), ...(category ? { category } : {}) };
    };
    const readings = valid.map(r => r.name.trim() === r.initial ? r.reading : retainedDeclaration(r.reading));
    if (targeted) {
      const lines = [...menu.lines], nextReadings = menu.lines.map((_, i) => menu.readings?.[i] ?? null);
      lines[focusIndex!] = valid[0].name.trim();
      nextReadings[focusIndex!] = retainedDeclaration(valid[0].reading);
      onSave({ lines, readings: nextReadings, uncertain: menu.uncertain });
    } else onSave({ lines: valid.map(r => r.name.trim()), readings, uncertain: menu.uncertain });
  }
  return (
    <Modal title={targeted ? 'Confirmar plato' : menu.lines.length ? 'Reajustar carta' : 'Añadir platos'} onClose={onClose} className="menu-editor"
      footer={<button className="primary full" type="submit" form="menu-editor-form" disabled={!valid.length}>
        {targeted ? 'Confirmar y actualizar' : menu.lines.length ? 'Actualizar resultados' : 'Ver resultados'}
      </button>}>
      <form id="menu-editor-form" onSubmit={e => { e.preventDefault(); save(); }}>
        <div className="menu-editor-list">
          {rows.map((row, i) => <div className="menu-editor-row" key={row.id}>
            <input ref={i === rows.length - 1 ? last : undefined} aria-label={'Plato ' + (i + 1)}
              placeholder="Nombre e ingredientes" value={row.name} autoComplete="off" lang="es"
              enterKeyHint="done" onChange={e => setRows(old => old.map(r => r.id === row.id ? { ...r, name: e.target.value } : r))} />
            {!targeted && <button type="button" className="icon-quiet remove-dish" aria-label={'Eliminar plato ' + (i + 1)}
              onClick={() => setRows(old => old.filter(r => r.id !== row.id))}><Trash2 size={18}/></button>}
          </div>)}
        </div>
        {targeted && rows[0]?.reading?.alternative && <button type="button" className="secondary full alternative-dish"
          onClick={() => setRows(old => old.map(r => ({ ...r, name: r.reading!.alternative! })))}>Usar «{rows[0].reading.alternative}»</button>}
        {!targeted && <button type="button" className="text-button add-dish" onClick={add} disabled={rows.length >= MAX_MENU_DISHES}><Plus size={19}/> Añadir plato</button>}
      </form>
    </Modal>
  );
}
