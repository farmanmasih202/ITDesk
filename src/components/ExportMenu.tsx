import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileSpreadsheet, FileText, Table2 } from 'lucide-react';

interface ExportMenuProps {
  label?: string;
  onExportCsv: () => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
  onExportFullWorkbook?: () => void;
  disabled?: boolean;
}

export function ExportMenu({
  label = 'Export',
  onExportCsv,
  onExportExcel,
  onExportPdf,
  onExportFullWorkbook,
  disabled = false,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-10 items-center gap-2 whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Download className="h-4 w-4 text-slate-500" />
        <span>{label}</span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {open && (
        <div
          className="absolute right-0 z-30 mt-1.5 w-56 rounded-md border border-slate-200 bg-white py-1.5 shadow-lg"
          role="menu"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onExportCsv();
              setOpen(false);
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Table2 className="h-4 w-4 text-slate-500" />
            <span>CSV spreadsheet (.csv)</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onExportExcel();
              setOpen(false);
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            <span>Excel workbook (.xlsx)</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onExportPdf();
              setOpen(false);
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-50"
          >
            <FileText className="h-4 w-4 text-red-700" />
            <span>PDF report (.pdf)</span>
          </button>
          {onExportFullWorkbook && (
            <>
              <div className="my-1 border-t border-slate-100" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onExportFullWorkbook();
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm font-medium text-blue-700 transition-colors hover:bg-blue-50"
              >
                <FileSpreadsheet className="h-4 w-4 text-blue-700" />
                <span>All 6 tabs workbook (.xlsx)</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
