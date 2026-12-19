import { useEffect, useState } from 'react';
import {
  FilePlus2,
  FolderOpen,
  Link2,
  LogOut,
  RefreshCw,
  Table2,
} from 'lucide-react';
import { DriveSpreadsheetFile } from '../types/itOps';
import { extractSpreadsheetId, listAppSpreadsheets } from '../services/sheetsApi';

interface SpreadsheetConnectViewProps {
  userEmail: string;
  userName: string;
  token: string;
  busy: boolean;
  error: string | null;
  onCreateSpreadsheet: (title: string) => Promise<void>;
  onConnectSpreadsheetId: (spreadsheetId: string) => Promise<void>;
  onSignOut: () => void;
  onUnauthorized: () => void;
}

export function SpreadsheetConnectView({
  userEmail,
  userName,
  token,
  busy,
  error,
  onCreateSpreadsheet,
  onConnectSpreadsheetId,
  onSignOut,
  onUnauthorized,
}: SpreadsheetConnectViewProps) {
  const [newTitle, setNewTitle] = useState('GridDesk IT Operations Database');
  const [sheetInput, setSheetInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveSpreadsheetFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(true);

  const loadFiles = async () => {
    setLoadingFiles(true);
    try {
      const files = await listAppSpreadsheets(token);
      setDriveFiles(files);
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        onUnauthorized();
      }
      setDriveFiles([]);
    } finally {
      setLoadingFiles(false);
    }
  };

  useEffect(() => {
    void loadFiles();
  }, [token]);

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const id = extractSpreadsheetId(sheetInput);
    if (!id) {
      setLocalError('Please paste a valid Google Sheets URL or spreadsheet ID.');
      return;
    }
    await onConnectSpreadsheetId(id);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!newTitle.trim()) {
      setLocalError('Please enter a spreadsheet name.');
      return;
    }
    await onCreateSpreadsheet(newTitle.trim());
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-xs font-bold text-white">
              GD
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              GridDesk
            </span>
          </div>

          <div className="flex items-center gap-4 min-w-0">
            <div className="hidden text-right sm:block">
              <div className="truncate text-sm font-medium text-slate-900">
                {userName}
              </div>
              <div className="truncate text-xs text-slate-500">{userEmail}</div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Connect your Google Worksheet database
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            Create a fresh six-tab spreadsheet configured for departments, computer systems, complaints, daily routine tasks, network health, and team roles—or open an existing spreadsheet.
          </p>
        </div>

        {(error || localError) && (
          <div
            role="alert"
            className="mt-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {localError || error}
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Option 1: Create New */}
          <form
            onSubmit={handleCreateSubmit}
            className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-6"
          >
            <div>
              <div className="flex items-center gap-2.5 text-slate-900">
                <FilePlus2 className="h-5 w-5 text-blue-700" />
                <h2 className="text-base font-semibold">
                  Create a new spreadsheet
                </h2>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Initializes clean headers for Departments, Complaints, Systems, DailyTasks, NetworkHealth, and TeamRoles with your account registered as Admin.
              </p>

              <label
                htmlFor="new-sheet-title"
                className="mt-5 block text-xs font-medium text-slate-700"
              >
                Spreadsheet title
              </label>
              <input
                id="new-sheet-title"
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                disabled={busy}
                className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
                placeholder="e.g., HQ IT Operations 2026"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-md bg-blue-700 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
            >
              <FilePlus2 className="h-4 w-4" />
              {busy ? 'Creating spreadsheet...' : 'Create Google Spreadsheet'}
            </button>
          </form>

          {/* Option 2: Connect by URL / ID */}
          <form
            onSubmit={handleLinkSubmit}
            className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-6"
          >
            <div>
              <div className="flex items-center gap-2.5 text-slate-900">
                <Link2 className="h-5 w-5 text-slate-700" />
                <h2 className="text-base font-semibold">
                  Connect by URL or ID
                </h2>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Paste the link or ID of a Google Spreadsheet your team already shares. Missing IT worksheet tabs can be initialized after connection.
              </p>

              <label
                htmlFor="existing-sheet-url"
                className="mt-5 block text-xs font-medium text-slate-700"
              >
                Google Sheets URL or Spreadsheet ID
              </label>
              <input
                id="existing-sheet-url"
                type="text"
                value={sheetInput}
                onChange={(e) => setSheetInput(e.target.value)}
                disabled={busy}
                className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
                placeholder="https://docs.google.com/spreadsheets/d/..."
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              <FolderOpen className="h-4 w-4" />
              {busy ? 'Connecting...' : 'Open Spreadsheet'}
            </button>
          </form>
        </div>

        {/* App-accessible Drive spreadsheets */}
        <section className="mt-8 rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Available spreadsheets in your Drive
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Spreadsheets created with or authorized for GridDesk.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadFiles()}
              disabled={loadingFiles || busy}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingFiles ? 'animate-spin' : ''}`}
              />
              Refresh list
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {loadingFiles ? (
              <div className="space-y-3 px-6 py-5">
                <div className="h-9 animate-pulse rounded bg-slate-100" />
                <div className="h-9 animate-pulse rounded bg-slate-100" />
              </div>
            ) : driveFiles.length === 0 ? (
              <div className="px-6 py-8 text-center text-sm text-slate-500">
                No spreadsheets created with GridDesk yet. Create a new one above or paste an existing sheet URL.
              </div>
            ) : (
              driveFiles.map((file) => (
                <div
                  key={file.id}
                  className="flex flex-col gap-3 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Table2 className="h-4.5 w-4.5 shrink-0 text-emerald-700" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-slate-900">
                        {file.name}
                      </div>
                      <div className="truncate font-mono text-xs text-slate-500">
                        {file.id}
                        {file.modifiedTime
                          ? ` · Updated ${new Date(file.modifiedTime).toLocaleDateString()}`
                          : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onConnectSpreadsheetId(file.id)}
                    className="h-9 whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-800 transition-colors hover:border-blue-600 hover:text-blue-700 disabled:opacity-50"
                  >
                    Connect
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
