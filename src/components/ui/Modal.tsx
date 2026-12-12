import React from 'react';

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, onClose, title, children, maxWidth = 'max-w-md' }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-on-surface/40 p-0 sm:p-4">
      <div
        className={`bg-surface border border-outline-variant rounded-t-lg sm:rounded-md w-full ${maxWidth} max-h-[90vh] overflow-y-auto text-on-surface shadow-xl`}
      >
        <div className="flex items-center justify-between px-gutter-lg py-gutter-md border-b border-outline-variant sticky top-0 bg-surface">
          <h3 className="font-headline text-headline-md">{title}</h3>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="inline-flex items-center justify-center w-9 h-9 rounded bg-surface border border-outline-variant text-on-surface-variant hover:bg-surface-container-low transition-colors duration-120"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
        <div className="p-gutter-lg">{children}</div>
      </div>
    </div>
  );
};
