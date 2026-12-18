import { useEffect, useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

interface UploadModalProps {
  onFilesSelected: (files: File[]) => void;
  isIngesting: boolean;
  errorMessage: string | null;
  onClose: () => void;
}

export function UploadModal({
  onFilesSelected,
  isIngesting,
  errorMessage,
  onClose,
}: UploadModalProps) {
  const { t } = useI18n();
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.uploadModal.modalTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg max-h-[90dvh] rounded-2xl border border-[#2c3440] bg-[#1f262d] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#2c3440] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#eef2f6]">{t.uploadModal.modalTitle}</h2>
            <p className="text-xs text-[#99aabb]">{t.uploadModal.modalSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.uploadModal.closeAria}
            className="rounded-lg p-1.5 text-[#99aabb] hover:bg-[#283038] hover:text-[#eef2f6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const dropped = Array.from(e.dataTransfer.files);
              if (dropped.length > 0) {
                onFilesSelected(dropped);
              }
            }}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                inputRef.current?.click();
              }
            }}
            className={`rounded-xl border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${
              dragging
                ? 'border-[#00e054] bg-[#00e054]/10'
                : 'border-[#2c3440] bg-[#14181c] hover:border-[#40bcf4]'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".zip,.csv"
              multiple
              onChange={(e) => {
                const selected = Array.from(e.target.files ?? []);
                if (selected.length > 0) {
                  onFilesSelected(selected);
                }
                e.target.value = '';
              }}
              className="hidden"
            />
            <Upload className="w-7 h-7 text-[#00e054] mx-auto mb-3" />
            <p className="text-sm font-semibold text-[#eef2f6]">
              {isIngesting ? t.uploadModal.processing : t.uploadModal.dropLabel}
            </p>
            <p className="mt-1 text-xs text-[#99aabb]">{t.uploadModal.browseHint}</p>
          </div>

          {errorMessage && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              {errorMessage}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
