import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  MinusCircle,
  type LucideIcon,
} from 'lucide-react';
import { STATUS, type Status } from '../domain';
export const STATUS_ICONS: Record<Status, LucideIcon> = {
  avoid: MinusCircle,
  check: AlertTriangle,
  ok: CheckCircle2,
  unknown: CircleHelp,
};
export function StatusPill({ status }: { status: Status }) {
  const Icon = STATUS_ICONS[status];
  return (
    <span className={'pill ' + status}>
      <Icon size={15} />
      {STATUS[status].short}
    </span>
  );
}
