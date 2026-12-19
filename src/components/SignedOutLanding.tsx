import { ShieldCheck, Table2, Network, Monitor } from 'lucide-react';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export function SignedOutLanding({
  onSignIn,
  isSigningIn,
  notice,
}: SignedOutLandingProps) {
  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col justify-between px-6 py-8 md:px-10">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-8 border-b border-slate-200 pb-5">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-xs font-bold tracking-tight text-white">
              GD
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              GridDesk
            </span>
          </div>
          <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
            Google Sheets IT Operations
          </span>
        </header>

        {/* Main 2-column balanced split */}
        <main className="my-12 grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="text-xs font-semibold tracking-wide text-blue-700">
              IT Team Daily Operations Workspace
            </p>
            <h1 className="mt-3 text-4xl font-bold leading-[1.12] tracking-tight text-slate-900 sm:text-5xl">
              Manage systems, tickets, and network health directly on Google Sheets.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
              Connect your Google account to turn a Google Spreadsheet into a live, role-controlled IT operations database. Track assigned computer systems per department, update complaint statuses, monitor network zones, and export clean CSV, Excel, and PDF reports.
            </p>

            <div className="mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-state" />
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {isSigningIn ? 'Connecting account...' : 'Sign in with Google'}
                  </span>
                </div>
              </button>
            </div>

            {notice && (
              <div
                role="alert"
                className="mt-4 max-w-lg rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
              >
                {notice}
              </div>
            )}

            <p className="mt-5 text-xs leading-relaxed text-slate-500">
              Requests permission to access Google Sheets and app-created Google Drive spreadsheets so your records stay inside your organization&apos;s own spreadsheet.
            </p>
          </div>

          {/* Right side: crisp capability list on flat bordered surface */}
          <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-7 lg:col-span-5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                What connecting unlocks
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Every record syncs directly with six worksheet tabs.
              </p>

              <div className="mt-6 divide-y divide-slate-100">
                <div className="flex items-start gap-3.5 py-4 first:pt-0">
                  <Table2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-blue-700" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Live Google Sheets Database
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Create a new spreadsheet in one click or link an existing IT sheet URL. Inline edits write back with explicit confirmation.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 py-4">
                  <Monitor className="mt-0.5 h-4.5 w-4.5 shrink-0 text-blue-700" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Systems, Tickets &amp; Daily Routine
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Monitor computer system counts per department, add departments, track complaint resolutions, and manage daily shift tasks.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 py-4">
                  <Network className="mt-0.5 h-4.5 w-4.5 shrink-0 text-blue-700" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Network Health Monitoring
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Log and view real-time uptime, latency, bandwidth, and packet loss across departmental network zones.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 py-4 last:pb-0">
                  <ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-blue-700" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Role-Based Access Control
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Assign Admin, IT Lead, Technician, or Viewer permissions in your sheet to control editing and deletion access.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
              Exports supported: CSV · Excel (.xlsx) · PDF report
            </div>
          </div>
        </main>

        <footer className="border-t border-slate-200 pt-5 text-xs text-slate-500">
          GridDesk · Enterprise IT Operations · Access tokens remain strictly in memory for your active session.
        </footer>
      </div>
    </div>
  );
}
