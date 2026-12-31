import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import './Modal.css';
export function Modal({
  title,
  onClose,
  children,
  footer,
  navigation,
  contentKey,
  className,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  navigation?: ReactNode;
  contentKey?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    close = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    d?.showModal();
    document.body.style.overflow = 'hidden';
    close.current?.focus({ preventScroll: true });
    return () => {
      d?.close();
      document.body.style.overflow = overflow;
      previous?.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => { if (body.current) body.current.scrollTop = 0; }, [contentKey]);
  return (
    <dialog
      ref={ref}
      className={'modal' + (className ? ' ' + className : '')}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="modal-header">
        <h2 id={titleId}>{title}</h2>
        <button ref={close} className="icon-quiet" aria-label="Cerrar" onClick={onClose}>
          <X size={24} />
        </button>
      </div>
      {navigation}
      <div ref={body} className="modal-body">{children}</div>
      {footer && <div className="modal-footer">{footer}</div>}
    </dialog>
  );
}
