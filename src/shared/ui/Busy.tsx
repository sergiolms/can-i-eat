import { LoaderCircle } from 'lucide-react';
export function Busy({ label = 'Consultando…' }: { label?: string }) {
  return (
    <div className="busy" role="status">
      <LoaderCircle size={21} className="spin" />
      {label}
    </div>
  );
}
