import { Search, type LucideIcon } from 'lucide-react';
export function Empty({
  icon: Icon = Search,
  title,
  description,
}: {
  icon?: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="empty">
      <span className="empty-art" aria-hidden="true">
        <Icon size={31} />
        <i />
        <b />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}
