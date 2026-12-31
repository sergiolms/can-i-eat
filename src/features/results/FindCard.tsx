import { ArrowUpRight, ChevronDown, CircleHelp } from 'lucide-react';
import { SOURCES, STATUS, normalize, type Finding } from '../../shared/domain';
import { STATUS_ICONS } from '../../shared/ui';

export function FindCard({ finding, compact = false }: { finding: Finding; compact?: boolean }) {
  const Icon = STATUS_ICONS[finding.status];
  return (
    <details className={'finding ' + finding.status + (compact ? ' compact-finding' : '')}>
      <summary className="finding-summary">
        <span className="finding-symbol"><Icon size={20} aria-hidden="true"/><span className="sr-only">{STATUS[finding.status].label}</span></span>
        <div className="finding-copy">
          <h3>{finding.title}</h3>
          {finding.question && <p className="quick-action"><CircleHelp size={15}/><span>{finding.question}</span></p>}
          {!finding.question && <p>{finding.detail}</p>}
        </div>
        <ChevronDown size={18} className="detail-chevron"/>
      </summary>
      <div className="finding-more">
        {finding.question && <p>{finding.detail}</p>}
        {finding.matched && normalize(finding.matched) !== normalize(finding.title) && (
          <span className="detected">Ingrediente: {finding.matched}</span>
        )}
        <a className="source-link" href={SOURCES[finding.source].url} target="_blank" rel="noreferrer">
          {SOURCES[finding.source].title}<ArrowUpRight size={13}/>
        </a>
      </div>
    </details>
  );
}
