import { ArrowUpRight, CircleHelp } from 'lucide-react';
import { SOURCES, normalize, type Finding } from '../../shared/domain';
import { StatusPill } from '../../shared/ui';
export function FindCard({ finding }: { finding: Finding }) {
  return (
    <article className={'finding ' + finding.status}>
      <div className="finding-heading">
        <div>
          <h3>{finding.title}</h3>
          {finding.matched && normalize(finding.matched) !== normalize(finding.title) && (
            <span className="detected">Detectado: {finding.matched}</span>
          )}
        </div>
        <StatusPill status={finding.status} />
      </div>
      <p>{finding.detail}</p>
      {finding.question && (
        <div className="question">
          <CircleHelp size={18} />
          <span>{finding.question}</span>
        </div>
      )}
      <a
        className="source-link"
        href={SOURCES[finding.source].url}
        target="_blank"
        rel="noreferrer"
      >
        {SOURCES[finding.source].title}
        <ArrowUpRight size={13} />
      </a>
    </article>
  );
}
