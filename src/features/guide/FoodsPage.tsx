import { useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, Search } from 'lucide-react';
import type { Profile } from '../../shared/domain';
import { Empty } from '../../shared/ui';
import { FOODS, CATALOG_TERMS, searchFoods } from '../food-safety';
import { FoodRow } from './FoodRow';
import './FoodsPage.css';
export function FoodsPage({
  profile,
  onOpen,
}: {
  profile: Profile;
  onOpen: (name: string) => void;
}) {
  const [query, setQuery] = useState(''),
    [category, setCategory] = useState('Todos'),
    [show, setShow] = useState(12);
  const categories = ['Todos', ...new Set(FOODS.map((f) => f.category)), 'Catálogo adicional'];
  const foods = useMemo(
    () =>
      (!query.trim() && category === 'Catálogo adicional'
        ? CATALOG_TERMS
        : searchFoods(query)
      ).filter((f) => category === 'Todos' || f.category === category),
    [query, category]
  );
  const rows = foods.slice(0, show);
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <section className="guide-heading">
        <h1>Guía de alimentos</h1>
        <p>
          {FOODS.length.toLocaleString('es-ES')} fichas ·{' '}
          {CATALOG_TERMS.length.toLocaleString('es-ES')} términos adicionales
        </p>
        <form
          className="lookup-form hero-search"
          onSubmit={(e) => {
            e.preventDefault();
            if (query.trim()) {
              input.current?.blur();
              onOpen(query.trim());
            }
          }}
        >
          <Search size={20} aria-hidden="true" />
          <input
            ref={input}
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            aria-label="Buscar en la guía"
            placeholder="Alimento o plato"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCategory('Todos');
              setShow(12);
            }}
          />
          <button className="primary icon-button" aria-label="Consultar" disabled={!query.trim()} type="submit">
            <ArrowRight size={22} />
          </button>
        </form>
      </section>
      <section aria-label="Guía de alimentos">
        <div className="section-header">
          <div>
            <h2>{query.trim() ? 'Coincidencias' : 'Todos los alimentos'}</h2>
            <p aria-live="polite">
              {foods.length} {foods.length === 1 ? 'alimento' : 'alimentos'}
            </p>
          </div>
          <label className="select-wrap">
            <span className="sr-only">Categoría de alimentos</span>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setShow(12);
              }}
            >
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" size={17} />
          </label>
        </div>
        <div className="food-grid">
          {rows.map((food) => (
            <FoodRow
              key={food.name}
              food={food}
              profile={profile}
              onClick={() => onOpen(food.name)}
            />
          ))}
        </div>
        {!foods.length && (
          <Empty
            title="No hay coincidencias en la guía"
            description="Pulsa Consultar para revisar el texto con el motor de reglas."
          />
        )}
        {foods.length > show && (
          <button className="secondary more" onClick={() => setShow((x) => x + 18)}>
            Ver más alimentos <ChevronDown size={18} />
          </button>
        )}
      </section>
    </>
  );
}
