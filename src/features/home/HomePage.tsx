import { useId, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, Search, X, AlertTriangle } from 'lucide-react';
import type { Product, Profile } from '../../shared/domain';
import { Busy } from '../../shared/ui';
import { searchFoods } from '../food-safety';
import { normalizeCode, useProductLookup, ProductSearchResults, Scanner } from '../products';
import { FoodRow } from '../guide';
import { FoodIllustration, MenuIllustration } from './Illustrations';
import './HomePage.css';
const QUICK = [
  'Jamón serrano',
  'Queso de cabra',
  'Atún claro',
  'Miel',
  'Huevo cocido',
  'Infusiones',
];
export function HomePage({
  profile,
  visible,
  onFood,
  onProduct,
  onMenu,
}: {
  profile: Profile;
  visible: boolean;
  onFood: (name: string) => void;
  onProduct: (p: Product) => void;
  onMenu: () => void;
}) {
  const [query, setQuery] = useState(''),
    [scope, setScope] = useState<'food' | 'product'>('food'),
    [active, setActive] = useState(-1),
    [dismissed, setDismissed] = useState(false),
    [matchLimit, setMatchLimit] = useState(6);
  const input = useRef<HTMLInputElement>(null),
    listId = useId(),
    scopeId = useId();
  const term = query.trim(),
    digits = /^\d[\d\s]*$/.test(term),
    code = normalizeCode(query);
  const allMatches = useMemo(
    () => (scope === 'food' && term && !digits ? searchFoods(term) : []),
    [scope, term, digits]
  );
  const matches = allMatches.slice(0, matchLimit);
  const expanded = matches.length > 0 && !dismissed,
    searching = !!term;
  const products = useProductLookup({ visible, productScope: scope === 'product', onProduct });
  const {
    busy,
    error,
    lookup,
    lookupBusy,
    searched,
    submitted,
    spain,
    setSpain,
    setLookupError,
    isFetchingNextPage,
  } = products;
  function resetSearch() {
    products.reset();
    setActive(-1);
    setDismissed(false);
    setMatchLimit(6);
  }
  function search(region = spain) {
    products.search(term, region);
  }
  function choose(name: string) {
    input.current?.blur();
    setActive(-1);
    onFood(name);
  }
  function submit() {
    if (!term || busy) return;
    input.current?.blur();
    if (digits) {
      if (code) void lookup(code);
      else setLookupError('El código debe tener 8, 12, 13 o 14 dígitos.');
      return;
    }
    if (scope === 'product') {
      void search();
      return;
    }
    if (expanded && active >= 0 && matches[active]) choose(matches[active].name);
    else choose(term);
  }
  function manual() {
    resetSearch();
    setScope('product');
    input.current?.focus();
  }
  return (
    <div className={'home-page' + (searching ? ' is-searching' : '')}>
      <section className="home-hero">
        <div className="hero-heading">
          <div className="hero-copy">
            <h1>
              ¿Puedo <em>comerlo?</em>
            </h1>
            <p>Compruébalo antes de comer.</p>
          </div>
          <FoodIllustration />
        </div>
        <div className="search-scopes" role="group" aria-label="Tipo de consulta">
          {(['food', 'product'] as const).map((s) => (
            <label key={s}>
              <input
                type="radio"
                name={scopeId}
                checked={scope === s}
                onChange={() => {
                  resetSearch();
                  setScope(s);
                }}
              />
              <span>{s === 'food' ? 'Alimentos' : 'Productos'}</span>
            </label>
          ))}
        </div>
        <form
          className="lookup-form hero-search unified-search"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Search size={20} aria-hidden="true" />
          <input
            ref={input}
            type="search"
            role={scope === 'food' ? 'combobox' : undefined}
            aria-expanded={scope === 'food' ? expanded : undefined}
            aria-autocomplete={scope === 'food' ? 'list' : undefined}
            aria-controls={scope === 'food' ? listId : undefined}
            aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
            autoComplete="off"
            enterKeyHint="search"
            aria-label={scope === 'food' ? 'Buscar alimento' : 'Producto o marca'}
            placeholder={scope === 'food' ? 'Alimento o código' : 'Producto, marca o código'}
            value={query}
            onChange={(e) => {
              resetSearch();
              setQuery(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' && matches.length) {
                e.preventDefault();
                setDismissed(false);
                setActive((i) => (i + 1) % matches.length);
              } else if (e.key === 'ArrowUp' && matches.length) {
                e.preventDefault();
                setDismissed(false);
                setActive((i) => (i <= 0 ? matches.length - 1 : i - 1));
              } else if (e.key === 'Escape') {
                setActive(-1);
                setDismissed(true);
              }
            }}
          />
          {term && (
            <button
              type="button"
              className="icon-quiet clear-search"
              aria-label="Borrar búsqueda"
              onClick={() => {
                resetSearch();
                setQuery('');
                input.current?.focus();
              }}
            >
              <X size={19} />
            </button>
          )}
          <button
            className="primary icon-button"
            aria-label="Consultar"
            disabled={!term || busy || (scope === 'product' && !digits && term.length < 2)}
            type="submit"
          >
            <ArrowRight size={22} />
          </button>
        </form>
        {scope === 'product' && (
          <label className="search-options check-label">
            <input
              type="checkbox"
              checked={spain}
              onChange={(e) => {
                setSpain(e.target.checked);
                if (submitted) search(e.target.checked);
              }}
              disabled={busy}
            />
            Priorizar España
          </label>
        )}
      </section>
      <div className="home-matches" hidden={!term || digits || scope !== 'food'}>
        <div className="home-match-heading">
          <h2>{expanded ? 'Coincidencias' : 'Consulta por texto'}</h2>
        </div>
        <div
          className="food-grid"
          id={listId}
          role="listbox"
          aria-label="Coincidencias de alimentos"
          hidden={!expanded}
        >
          {matches.map((food, i) => (
            <FoodRow
              food={food}
              profile={profile}
              className={active === i ? 'keyboard-selected' : ''}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={active === i}
              key={food.name}
              onClick={() => choose(food.name)}
            />
          ))}
        </div>
        {expanded && allMatches.length > matches.length && (
          <button className="secondary more" onClick={() => setMatchLimit((x) => x + 12)}>
            Ver más coincidencias ({allMatches.length - matches.length}) <ChevronDown size={17} />
          </button>
        )}
        {!matches.length && (
          <p className="small">
            No hay coincidencias en la guía. Puedes consultar el texto exacto.
          </p>
        )}
      </div>
      {busy && (
        <Busy
          label={
            lookupBusy
              ? 'Consultando producto…'
              : isFetchingNextPage
                ? 'Cargando más productos…'
                : 'Consultando productos…'
          }
        />
      )}
      {error && (
        <div className="error-box" role="alert">
          <AlertTriangle size={20} />
          {error}
        </div>
      )}
      {scope === 'product' && searched && (
        <ProductSearchResults lookup={products} term={term} profile={profile} />
      )}

      <div
        className="home-actions refined-actions"
        hidden={searching}
        aria-label="Comprobar con la cámara"
      >
        <Scanner busy={busy} onCode={lookup} visible={visible && !searching} onManual={manual} />
        <button className="action-tile menu-tile" onClick={onMenu}>
          <MenuIllustration />
          <div>
            <strong>Leer carta</strong>
            <small>Foto, PDF o texto</small>
          </div>
          <ArrowRight size={21} />
        </button>
      </div>
      <section className="quick-section" hidden={searching}>
        <h2>Consultas frecuentes</h2>
        <div className="chip-row">
          {QUICK.map((q) => (
            <button className="chip" key={q} onClick={() => choose(q)}>
              {q}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
