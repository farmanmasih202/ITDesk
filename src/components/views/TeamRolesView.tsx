import { useState } from 'react';
import {
  Check,
  ExternalLink,
  Pencil,
  Plus,
  Trash2,
  Unlink,
  X,
} from 'lucide-react';
import {
  DepartmentRecord,
  RolePermissions,
  SpreadsheetInfo,
  TeamRoleRecord,
  UserRole,
} from '../../types/itOps';
import { SlideDrawer } from '../SlideDrawer';

interface TeamRolesViewProps {
  roles: TeamRoleRecord[];
  departments: DepartmentRecord[];
  currentUserEmail: string;
  currentUserRole: UserRole;
  permissions: RolePermissions;
  spreadsheet: SpreadsheetInfo;
  liveSyncEnabled: boolean;
  onToggleLiveSync: (enabled: boolean) => void;
  onSaveRole: (
    data: Omit<TeamRoleRecord, 'sheetRow' | 'updated_at'>,
    existingRow?: number
  ) => void;
  onDeleteRole: (record: TeamRoleRecord) => void;
  onDisconnectSpreadsheet: () => void;
}

const MATRIX_ROWS: Array<{
  capability: string;
  admin: boolean;
  lead: boolean;
  tech: boolean;
  viewer: boolean;
}> = [
  { capability: 'View dashboards, search, filter & export', admin: true, lead: true, tech: true, viewer: true },
  { capability: 'Create & update complaints / statuses', admin: true, lead: true, tech: true, viewer: false },
  { capability: 'Manage computer systems & prep status', admin: true, lead: true, tech: true, viewer: false },
  { capability: 'Manage daily routine tasks & network checks', admin: true, lead: true, tech: true, viewer: false },
  { capability: 'Add & edit departments', admin: true, lead: true, tech: false, viewer: false },
  { capability: 'Delete complaints, systems, tasks & nodes', admin: true, lead: true, tech: false, viewer: false },
  { capability: 'Delete departments', admin: true, lead: false, tech: false, viewer: false },
  { capability: 'Manage user roles & access control', admin: true, lead: false, tech: false, viewer: false },
];

export function TeamRolesView({
  roles,
  departments,
  currentUserEmail,
  currentUserRole,
  permissions,
  spreadsheet,
  liveSyncEnabled,
  onToggleLiveSync,
  onSaveRole,
  onDeleteRole,
  onDisconnectSpreadsheet,
}: TeamRolesViewProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<TeamRoleRecord | null>(null);
  const [form, setForm] = useState({
    email: '',
    name: '',
    role: UserRole.Technician,
    department: 'IT Operations',
    active: true,
  });

  const openAdd = () => {
    setEditing(null);
    setForm({
      email: '',
      name: '',
      role: UserRole.Technician,
      department: 'IT Operations',
      active: true,
    });
    setDrawerOpen(true);
  };

  const openEdit = (r: TeamRoleRecord) => {
    setEditing(r);
    setForm({
      email: r.email,
      name: r.name,
      role: r.role,
      department: r.department,
      active: r.active,
    });
    setDrawerOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.email.trim()) return;
    onSaveRole(
      {
        email: form.email.trim().toLowerCase(),
        name: form.name.trim(),
        role: form.role,
        department: form.department.trim(),
        active: form.active,
      },
      editing?.sheetRow
    );
    setDrawerOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Spreadsheet Connection Settings */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900">
              Connected Google Worksheet database
            </h2>
            <p className="mt-1 text-sm font-medium text-slate-800">
              {spreadsheet.title}
            </p>
            <p className="mt-0.5 truncate font-mono text-xs text-slate-500">
              ID: {spreadsheet.id} · Tabs: {spreadsheet.existingTabs.join(', ')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={spreadsheet.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open in Google Sheets
            </a>
            <button
              type="button"
              onClick={onDisconnectSpreadsheet}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
            >
              <Unlink className="h-3.5 w-3.5" />
              Switch Spreadsheet
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <div className="text-xs text-slate-600">
            Signed in as{' '}
            <span className="font-medium text-slate-900">{currentUserEmail}</span>
            {' · '}
            Active role:{' '}
            <span className="font-semibold text-blue-700">{currentUserRole}</span>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={liveSyncEnabled}
              onChange={(e) => onToggleLiveSync(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            Auto-sync worksheet every 15 seconds
          </label>
        </div>
      </section>

      {/* Team Members & Roles Table */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Team members &amp; role assignments
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Stored in the TeamRoles tab. Unlisted users signing in default to Viewer (read-only).
            </p>
          </div>
          {permissions.canManageRoles && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-blue-700 px-3.5 text-xs font-medium text-white hover:bg-blue-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Member
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-6 py-3">Member</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {roles.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-sm text-slate-500"
                  >
                    No role assignments recorded yet.
                  </td>
                </tr>
              ) : (
                roles.map((r) => (
                  <tr key={`${r.email}-${r.sheetRow}`} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3">
                      <div className="font-medium text-slate-900">
                        {r.name || r.email}
                        {r.email === currentUserEmail.toLowerCase() && (
                          <span className="ml-2 text-xs font-normal text-slate-400">
                            (You)
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-slate-500">
                        {r.email}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      {r.department || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-blue-700">
                      {r.role}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs">
                      {r.active ? (
                        <span className="font-medium text-emerald-700">Active</span>
                      ) : (
                        <span className="font-medium text-slate-500">Inactive</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                      {r.updated_at || '—'}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 text-right">
                      {permissions.canManageRoles && (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(r)}
                            aria-label={`Edit role for ${r.email}`}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {r.email !== currentUserEmail.toLowerCase() && (
                            <button
                              type="button"
                              onClick={() => onDeleteRole(r)}
                              aria-label={`Remove ${r.email}`}
                              className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* RBAC Permissions Matrix */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Role permissions matrix
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Access enforced across all IT dashboard controls and Google Sheets updates
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-medium text-slate-600">
              <tr>
                <th className="px-6 py-2.5">Capability</th>
                <th className="px-4 py-2.5 text-center">Admin</th>
                <th className="px-4 py-2.5 text-center">IT Lead</th>
                <th className="px-4 py-2.5 text-center">Technician</th>
                <th className="px-4 py-2.5 text-center">Viewer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {MATRIX_ROWS.map((row) => (
                <tr key={row.capability}>
                  <td className="px-6 py-2.5 font-medium">{row.capability}</td>
                  {[row.admin, row.lead, row.tech, row.viewer].map((allowed, idx) => (
                    <td key={idx} className="px-4 py-2.5 text-center">
                      {allowed ? (
                        <Check className="mx-auto h-4 w-4 text-emerald-700" aria-label="Allowed" />
                      ) : (
                        <X className="mx-auto h-4 w-4 text-slate-300" aria-label="Restricted" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add / Edit Role Drawer */}
      <SlideDrawer
        open={drawerOpen}
        title={editing ? 'Edit member role' : 'Add team member'}
        subtitle="Writes to the TeamRoles tab in Google Sheets after confirmation."
        onClose={() => setDrawerOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Google account email *
            </label>
            <input
              type="email"
              required
              disabled={Boolean(editing)}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 font-mono text-sm disabled:bg-slate-50"
              placeholder="teammate@company.com"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Display name
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
              placeholder="Full name"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Role
              </label>
              <select
                value={form.role}
                onChange={(e) =>
                  setForm({ ...form, role: e.target.value as UserRole })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                {Object.values(UserRole).map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Department
              </label>
              <input
                list="dept-options-roles"
                value={form.department}
                onChange={(e) =>
                  setForm({ ...form, department: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
              />
              <datalist id="dept-options-roles">
                <option value="IT Operations" />
                {departments.map((d) => (
                  <option key={d.id} value={d.name} />
                ))}
              </datalist>
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            Account active (inactive accounts default to Viewer)
          </label>

          <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="h-10 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 rounded-md bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800"
            >
              {editing ? 'Save role' : 'Add member'}
            </button>
          </div>
        </form>
      </SlideDrawer>
    </div>
  );
}
