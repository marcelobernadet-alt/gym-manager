import React from 'react';
import { Modal } from './Modal';

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, message, confirmLabel = 'Confirmar', danger, onConfirm, onCancel }) => (
  <Modal open={open} onClose={onCancel} title={title}>
    <p className="font-body text-body-md text-on-surface-variant mb-gutter-lg">{message}</p>
    <div className="flex gap-gutter-sm">
      <button
        onClick={onCancel}
        className="flex-1 py-2.5 rounded bg-surface border border-outline-variant text-on-surface font-label text-label-lg hover:bg-surface-container-low transition-colors duration-120"
      >
        Cancelar
      </button>
      <button
        onClick={onConfirm}
        className={`flex-1 py-2.5 rounded font-label text-label-lg transition-colors duration-120 ${
          danger ? 'bg-error text-on-error hover:opacity-90' : 'bg-primary text-on-primary hover:bg-primary-container'
        }`}
      >
        {confirmLabel}
      </button>
    </div>
  </Modal>
);
