import { ChevronDown, CircleHelp } from 'lucide-react';
import { ORDER, type Finding } from '../../shared/domain';
import { FindCard } from './FindCard';
export function DishCard({ name, findings }: { name: string; findings: Finding[] }) {
  const priority = [...findings].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  return (
    <details className="dish">
      <summary>
        <div className="dish-summary">
          <div>
            <h3>{name}</h3>
            <p>
              {priority[0]?.title}
              {priority.length > 1 && (
                <span>
                  {' '}
                  · +{priority.length - 1} {priority.length === 2 ? 'aviso' : 'avisos'}
                </span>
              )}
            </p>
          </div>
          <ChevronDown className="detail-chevron" size={20} />
        </div>
        <span className="dish-preview">
          <span>{priority[0]?.detail}</span>
          {priority[0]?.question && (
            <span className="dish-quick-question">
              <CircleHelp size={17} />
              {priority[0].question}
            </span>
          )}
        </span>
      </summary>
      <div className="dish-details">
        {priority.map((f) => (
          <FindCard key={f.id} finding={f} />
        ))}
      </div>
    </details>
  );
}
