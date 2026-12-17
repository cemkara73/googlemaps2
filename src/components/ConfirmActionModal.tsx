import React from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

export interface ConfirmModalState {
  title: string;
  description: string;
  detailText?: string;
  confirmLabel: string;
  isDestructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface ConfirmActionModalProps {
  modal: ConfirmModalState | null;
  isBusy: boolean;
  onClose: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  modal,
  isBusy,
  onClose,
}) => {
  if (!modal) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {modal.isDestructive ? (
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-teal-700 shrink-0" aria-hidden="true" />
            )}
            <h2 id="confirm-modal-title" className="text-base font-bold text-slate-900">
              {modal.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Kapat"
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">{modal.description}</p>

        {modal.detailText && (
          <div className="px-3.5 py-2.5 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg break-words">
            {modal.detailText}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void modal.onConfirm()}
            className={`px-4 py-2 text-xs font-semibold text-white rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer ${
              modal.isDestructive
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-teal-700 hover:bg-teal-800'
            }`}
          >
            {isBusy ? 'İşleniyor...' : modal.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
