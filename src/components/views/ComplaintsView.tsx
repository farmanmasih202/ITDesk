import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  ComplaintCategory,
  ComplaintRecord,
  ComplaintStatus,
  DepartmentRecord,
  PriorityLevel,
  RolePermissions,
} from '../../types/itOps';
import {
  ExportColumn,
  exportToCsv,
  exportToExcel,
  exportToPdf,
} from '../../utils/exportData';
import { ExportMenu } from '../ExportMenu';
import { SlideDrawer } from '../SlideDrawer';
import { ComplaintStatusColor, PriorityLabel } from '../StatusText';
import { formatDateTimeDisplay } from '../../utils/formatDate';

interface ComplaintsViewProps {
  complaints: ComplaintRecord[];
  departments: DepartmentRecord[];
  permissions: RolePermissions;
  currentUserName: string;
  openNewComplaintSignal?: number;
  onSaveComplaint: (
    data: Omit<ComplaintRecord, 'sheetRow' | 'updated_at'>,
    existingRow?: number
  ) => void;
  onQuickStatusChange: (
    complaint: ComplaintRecord,
    next: ComplaintStatus
  ) => void;
  onDeleteComplaint: (complaint: ComplaintRecord) => void;
}

export function ComplaintsView({
  complaints,
  departments,
  permissions,
  currentUserName,
  openNewComplaintSignal = 0,
  onSaveComplaint,
  onQuickStatusChange,
  onDeleteComplaint,
}: ComplaintsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ComplaintRecord | null>(null);
  const [form, setForm] = useState({
    title: '',
    department: '',
    category: ComplaintCategory.Hardware,
    priority: PriorityLevel.Medium,
    status: ComplaintStatus.Open,
    reporter: '',
    assigned_to: currentUserName,
    resolution_notes: '',
    resolution_time: '',
  });

  const [lastSignal, setLastSignal] = useState(0);
  if (openNewComplaintSignal !== lastSignal && openNewComplaintSignal > 0) {
    setLastSignal(openNewComplaintSignal);
    setEditing(null);
    setForm({
      title: '',
      department: departments[0]?.name ?? '',
      category: ComplaintCategory.Hardware,
      priority: PriorityLevel.Medium,
      status: ComplaintStatus.Open,
      reporter: '',
      assigned_to: currentUserName,
      resolution_notes: '',
      resolution_time: '',
    });
    setDrawerOpen(true);
  }

  const departmentNames = useMemo(() => {
    const set = new Set<string>();
    departments.forEach((d) => set.add(d.name));
    complaints.forEach((c) => {
      if (c.department) set.add(c.department);
    });
    return Array.from(set).sort();
  }, [departments, complaints]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && c.priority !== priorityFilter) return false;
      if (deptFilter !== 'ALL' && c.department !== deptFilter) return false;
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.department.toLowerCase().includes(q) ||
        c.reporter.toLowerCase().includes(q) ||
        c.assigned_to.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [complaints, search, statusFilter, priorityFilter, deptFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      title: '',
      department: departments[0]?.name ?? '',
      category: ComplaintCategory.Hardware,
      priority: PriorityLevel.Medium,
      status: ComplaintStatus.Open,
      reporter: '',
      assigned_to: currentUserName,
      resolution_notes: '',
      resolution_time: '',
    });
    setDrawerOpen(true);
  };

  const openEdit = (c: ComplaintRecord) => {
    setEditing(c);
    setForm({
      title: c.title,
      department: c.department,
      category: c.category,
      priority: c.priority,
      status: c.status,
      reporter: c.reporter,
      assigned_to: c.assigned_to,
      resolution_notes: c.resolution_notes,
      resolution_time: c.resolution_time,
    });
    setDrawerOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    onSaveComplaint(
      {
        id: editing?.id ?? '',
        title: form.title.trim(),
        department: form.department.trim(),
        category: form.category,
        priority: form.priority,
        status: form.status,
        reporter: form.reporter.trim(),
        assigned_to: form.assigned_to.trim(),
        reported_at: editing?.reported_at ?? '',
        resolution_notes: form.resolution_notes.trim(),
        resolution_time: form.resolution_time.trim(),
      },
      editing?.sheetRow
    );
    setDrawerOpen(false);
  };

  const exportCols: ExportColumn<ComplaintRecord>[] = [
    { header: 'Ticket ID', accessor: (c) => c.id },
    { header: 'Issue', accessor: (c) => c.title },
    { header: 'Department', accessor: (c) => c.department },
    { header: 'Category', accessor: (c) => c.category },
    { header: 'Priority', accessor: (c) => c.priority },
    { header: 'Status', accessor: (c) => c.status },
    { header: 'Reporter', accessor: (c) => c.reporter },
    { header: 'Assigned To', accessor: (c) => c.assigned_to },
    { header: 'Reported At', accessor: (c) => c.reported_at },
    { header: 'Resolution Time', accessor: (c) => c.resolution_time },
    { header: 'Resolution Notes', accessor: (c) => c.resolution_notes },
  ];

  const statusTabs: Array<{ value: string; label: string }> = [
    { value: 'ALL', label: `All (${complaints.length})` },
    {
      value: ComplaintStatus.Open,
      label: `Open (${complaints.filter((c) => c.status === ComplaintStatus.Open).length})`,
    },
    {
      value: ComplaintStatus.InProgress,
      label: `In Progress (${complaints.filter((c) => c.status === ComplaintStatus.InProgress).length})`,
    },
    {
      value: ComplaintStatus.PendingParts,
      label: `Pending (${complaints.filter((c) => c.status === ComplaintStatus.PendingParts).length})`,
    },
    {
      value: ComplaintStatus.Resolved,
      label: `Resolved (${complaints.filter((c) => c.status === ComplaintStatus.Resolved).length})`,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Status segmented tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-md bg-slate-200/70 p-1">
          {statusTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`h-8 whitespace-nowrap rounded px-3 text-xs font-medium transition-colors ${
                statusFilter === tab.value
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <ExportMenu
            onExportCsv={() => exportToCsv('complaints-tickets', exportCols, filtered)}
            onExportExcel={() =>
              exportToExcel('complaints-tickets', 'Complaints', exportCols, filtered)
            }
            onExportPdf={() =>
              exportToPdf(
                'complaints-tickets',
                'IT Complaints & Ticket Status Report',
                `Filter: ${statusFilter} · ${priorityFilter}`,
                exportCols,
                filtered
              )
            }
          />
          {permissions.canCreateComplaints && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-md bg-blue-700 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              Add Complaint
            </button>
          )}
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ticket ID, issue, department, reporter..."
            className="h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
          />
        </div>
        <select
          aria-label="Filter by department"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700"
        >
          <option value="ALL">All Departments</option>
          {departmentNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700"
        >
          <option value="ALL">All Priorities</option>
          {Object.values(PriorityLevel).map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {/* Complaints Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-800">
              No complaints found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Log departmental hardware, software, or networking complaints to track resolution progress.
            </p>
            {permissions.canCreateComplaints && (
              <button
                type="button"
                onClick={openAdd}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-md bg-blue-700 px-3.5 text-xs font-medium text-white hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Log First Complaint
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-3">Ticket / Issue</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assigned To</th>
                  <th className="px-4 py-3">Reported / Time</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{c.title}</div>
                      <div className="mt-0.5 font-mono text-xs text-slate-500">
                        {c.id}
                        {c.reporter ? ` · By ${c.reporter}` : ''}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                      {c.department || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      {c.category}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <PriorityLabel priority={c.priority} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {permissions.canEditComplaints ? (
                        <select
                          aria-label={`Status for ${c.id}`}
                          value={c.status}
                          onChange={(e) =>
                            onQuickStatusChange(
                              c,
                              e.target.value as ComplaintStatus
                            )
                          }
                          className={`h-8 rounded border border-slate-300 bg-white px-2 text-xs font-semibold ${ComplaintStatusColor(
                            c.status
                          )}`}
                        >
                          {Object.values(ComplaintStatus).map((st) => (
                            <option key={st} value={st} className="text-slate-900">
                              {st}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span
                          className={`text-xs font-semibold ${ComplaintStatusColor(
                            c.status
                          )}`}
                        >
                          {c.status}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                      {c.assigned_to || 'Unassigned'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                      <div>{formatDateTimeDisplay(c.reported_at)}</div>
                      {c.resolution_time && (
                        <div className="mt-0.5 font-sans text-xs font-medium text-emerald-700">
                          Time: {c.resolution_time}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {permissions.canEditComplaints && (
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            aria-label={`Edit ${c.id}`}
                            className="rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-blue-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {permissions.canDeleteComplaints && (
                          <button
                            type="button"
                            onClick={() => onDeleteComplaint(c)}
                            aria-label={`Delete ${c.id}`}
                            className="rounded p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Drawer */}
      <SlideDrawer
        open={drawerOpen}
        title={editing ? `Edit complaint ${editing.id}` : 'Log new complaint'}
        subtitle="Changes write directly to the Complaints tab in Google Sheets after confirmation."
        onClose={() => setDrawerOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Issue summary *
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
              placeholder="e.g., Floor 3 Wi-Fi dropping every 20 minutes"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Department
              </label>
              <input
                list="dept-options-complaints"
                value={form.department}
                onChange={(e) =>
                  setForm({ ...form, department: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                placeholder="Select or type department"
              />
              <datalist id="dept-options-complaints">
                {departmentNames.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value as ComplaintCategory,
                  })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                {Object.values(ComplaintCategory).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Priority
              </label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm({
                    ...form,
                    priority: e.target.value as PriorityLevel,
                  })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                {Object.values(PriorityLevel).map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as ComplaintStatus,
                  })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                {Object.values(ComplaintStatus).map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Reported by
              </label>
              <input
                type="text"
                value={form.reporter}
                onChange={(e) => setForm({ ...form, reporter: e.target.value })}
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                placeholder="Requester name"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Assigned technician
              </label>
              <input
                type="text"
                value={form.assigned_to}
                onChange={(e) =>
                  setForm({ ...form, assigned_to: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                placeholder="Technician name"
              />
            </div>
          </div>

          {(form.status === ComplaintStatus.Resolved ||
            form.status === ComplaintStatus.Closed ||
            form.resolution_time.trim() !== '') && (
            <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3.5">
              <label className="block text-xs font-medium text-slate-700">
                Resolution time
              </label>
              <input
                type="text"
                value={form.resolution_time}
                onChange={(e) =>
                  setForm({ ...form, resolution_time: e.target.value })
                }
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                placeholder="e.g., 30 min, 1 hour, 1.5 hours"
              />
              <div className="flex flex-wrap gap-1.5">
                {['30 min', '1 hour', '1.5 hours', '2 hours'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      setForm({ ...form, resolution_time: preset })
                    }
                    className={`h-7 whitespace-nowrap rounded border px-2.5 text-xs font-medium transition-colors ${
                      form.resolution_time === preset
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Resolution / diagnostic notes
            </label>
            <textarea
              rows={4}
              value={form.resolution_notes}
              onChange={(e) =>
                setForm({ ...form, resolution_notes: e.target.value })
              }
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              placeholder="Steps taken, parts ordered, root cause..."
            />
          </div>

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
              {editing ? 'Save changes' : 'Create complaint'}
            </button>
          </div>
        </form>
      </SlideDrawer>
    </div>
  );
}
