import { ArrowUpRight, ChevronDown, CircleHelp, PencilLine } from 'lucide-react';
import { allergenName, ORDER, SOURCES, STATUS, type Finding, type MenuReading } from '../../shared/domain';
import { STATUS_ICONS } from '../../shared/ui';
import { FindCard } from './FindCard';

export function DishCard({ name, findings, reading, onEdit }: { name: string; findings: Finding[]; reading?: MenuReading | null; onEdit: () => void }) {
  const priority = [...findings].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  const primary = priority[0];
  const Icon = STATUS_ICONS[primary.status];
  const doubtful = !!reading?.uncertain || !!reading?.alternative;
  const ocrPrimary = primary.id === 'ocr-uncertain';
  const compactDetail = primary.detail
    .replace(' La valoración general no sustituye las recomendaciones individuales.', '')
    .replace(' Confirma los ingredientes no indicados en la carta.', '');
  // Secondary risk summaries remain visible, even with details collapsed.
  const secondary = priority.slice(1).filter(f => f.status !== 'ok' && f.id !== 'ocr-uncertain' && !(primary.id === 'ai-possible' && f.status === 'unknown'));
  return (
    <article className="dish-item">
    <details className={'dish ' + primary.status}>
      <summary>
        <span className="dish-symbol"><Icon size={20} aria-hidden="true"/><span className="sr-only">{STATUS[primary.status].label}</span></span>
        <div className="dish-main">
          <div className="dish-summary">
            <h3>{name}</h3><ChevronDown className="detail-chevron" size={18}/>
          </div>
          <p className="dish-reason">{primary.title}</p>
          {secondary.length > 0 && <p className="dish-secondary-risks">{secondary.map(f => f.title).join(" · ")}</p>}
          {primary.question && !ocrPrimary && <span className="dish-quick-question"><CircleHelp size={16}/>{primary.question}</span>}
          {!primary.question && <span className="dish-preview">{compactDetail}</span>}
        </div>
      </summary>
      <div className="dish-details">
        {!!reading?.declaredAllergens?.length && <p><strong>Alérgenos declarados:</strong> {reading.declaredAllergens.map(allergenName).join(', ')}</p>}
        {(primary.question || compactDetail !== primary.detail) && <p>{primary.detail}</p>}
        <a className="source-link" href={SOURCES[primary.source].url} target="_blank" rel="noreferrer">
          {SOURCES[primary.source].title}<ArrowUpRight size={13}/>
        </a>
        {priority.slice(1).map(f => <FindCard key={f.id} finding={f} compact />)}
      </div>
    </details>
    {doubtful && <div className="dish-uncertain">
      <div><strong>{reading?.alternative ? '¿Hemos leído bien este plato?' : 'No se lee bien este plato'}</strong>{reading?.alternative && <p>¿Podría ser «{reading.alternative}»?</p>}</div>
      <button className="text-button" onClick={onEdit} aria-label={'Modificar ' + name}><PencilLine size={15}/> Modificar</button>
    </div>}
    </article>
  );
}
