"use client";
import { useEffect, useRef, type ReactNode } from "react";

/** <dialog> nativo: foco preso, Esc fecha, acessível por padrão. */
export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className={`m-auto max-h-[90vh] w-[calc(100vw-2rem)] overflow-y-auto rounded-lg border border-border bg-surface p-0 shadow-[var(--shadow-lg)] ${wide ? "max-w-2xl" : "max-w-md"}`}
    >
      {open && (
        <div className="p-5">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 className="text-base font-semibold">{title}</h2>
            <button type="button" onClick={onClose} className="-m-1 rounded p-1 text-fg-3 hover:text-fg" aria-label="Fechar">✕</button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
