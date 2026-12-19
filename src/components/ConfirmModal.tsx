import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { ConfirmRequest } from '../types/itOps';

interface ConfirmModalProps {
  request: ConfirmRequest | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (inputValue?: string) => void;
}

export function ConfirmModal({
  request,
  busy,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [inputValue, setInputValue] = useState('');

  useEffect(() => {
    if (!request) return;
    setInputValue(request.inputPrompt?.initialValue ?? '');
    if (request.inputPrompt) {
      window.setTimeout(() => inputRef.current?.focus(), 0);
    } else {
      cancelBtnRef.current?.focus();
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [request, busy, onCancel]);

  if (!request) return null;

  const handleConfirmClick = () => {
    onConfirm(request.inputPrompt ? inputValue.trim() : undefined);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border ${
                request.destructive
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : 'border-blue-200 bg-blue-50 text-blue-700'
              }`}
            >
              {request.destructive ? (
                <AlertTriangle className="h-4.5 w-4.5" />
              ) : (
                <CheckCircle2 className="h-4.5 w-4.5" />
              )}
            </div>
            <div>
              <h3
                id="confirm-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                {request.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {request.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close confirmation dialog"
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {request.details && request.details.length > 0 && (
          <ul className="mt-4 space-y-1.5 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-700">
            {request.details.map((line, i) => (
              <li key={i} className="font-mono leading-relaxed">
                {line}
              </li>
            ))}
          </ul>
        )}

        {request.inputPrompt && (
          <div className="mt-4 space-y-2.5">
            <label
              htmlFor="confirm-modal-input"
              className="block text-xs font-medium text-slate-700"
            >
              {request.inputPrompt.label}
            </label>
            <input
              ref={inputRef}
              id="confirm-modal-input"
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !busy) {
                  e.preventDefault();
                  handleConfirmClick();
                }
              }}
              placeholder={request.inputPrompt.placeholder}
              disabled={busy}
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
            />
            {request.inputPrompt.presets &&
              request.inputPrompt.presets.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {request.inputPrompt.presets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={busy}
                      onClick={() => setInputValue(preset)}
                      className={`h-7 whitespace-nowrap rounded border px-2.5 text-xs font-medium transition-colors ${
                        inputValue === preset
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              )}
            {request.inputPrompt.helperText && (
              <p className="text-xs text-slate-500">
                {request.inputPrompt.helperText}
              </p>
            )}
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="h-10 whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmClick}
            disabled={busy}
            className={`h-10 whitespace-nowrap shrink-0 rounded-md px-4 text-sm font-medium text-white transition-colors disabled:opacity-60 ${
              request.destructive
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-blue-700 hover:bg-blue-800'
            }`}
          >
            {busy ? 'Saving...' : request.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
