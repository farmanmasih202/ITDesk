import { useMemo, useState } from 'react';
import { CheckSquare, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  DailyTaskRecord,
  PriorityLevel,
  RolePermissions,
  TaskCategory,
  TaskStatus,
} from '../../types/itOps';
import {
  ExportColumn,
  exportToCsv,
  exportToExcel,
  exportToPdf,
} from '../../utils/exportData';
import { ExportMenu } from '../ExportMenu';
import { SlideDrawer } from '../SlideDrawer';
import { PriorityLabel, TaskStatusLabel } from '../StatusText';
import { formatDateTimeDisplay } from '../../utils/formatDate';

interface DailyTasksViewProps {
  tasks: DailyTaskRecord[];
  permissions: RolePermissions;
  currentUserName: string;
  onSaveTask: (
    data: Omit<DailyTaskRecord, 'sheetRow' | 'updated_at'>,
    existingRow?: number
  ) => void;
  onQuickTaskStatus: (task: DailyTaskRecord, next: TaskStatus) => void;
  onDeleteTask: (task: DailyTaskRecord) => void;
}

export function DailyTasksView({
  tasks,
  permissions,
  currentUserName,
  onSaveTask,
  onQuickTaskStatus,
  onDeleteTask,
}: DailyTasksViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<DailyTaskRecord | null>(null);
  const [form, setForm] = useState({
    title: '',
    category: TaskCategory.Routine,
    priority: PriorityLevel.Medium,
    status: TaskStatus.Todo,
    assigned_to: currentUserName,
    due_time: '17:00',
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.assigned_to.toLowerCase().includes(q) ||
        t.notes.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q)
      );
    });
  }, [tasks, search, statusFilter, categoryFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      title: '',
      category: TaskCategory.Routine,
      priority: PriorityLevel.Medium,
      status: TaskStatus.Todo,
      assigned_to: currentUserName,
      due_time: '17:00',
      notes: '',
    });
    setDrawerOpen(true);
  };

  const openEdit = (t: DailyTaskRecord) => {
    setEditing(t);
    setForm({
      title: t.title,
      category: t.category,
      priority: t.priority,
      status: t.status,
      assigned_to: t.assigned_to,
      due_time: t.due_time,
      notes: t.notes,
    });
    setDrawerOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    onSaveTask(
      {
        id: editing?.id ?? '',
        title: form.title.trim(),
        category: form.category,
        priority: form.priority,
        status: form.status,
        assigned_to: form.assigned_to.trim(),
        due_time: form.due_time.trim(),
        notes: form.notes.trim(),
        posted_at: editing?.posted_at ?? '',
        completed_at: editing?.completed_at ?? '',
      },
      editing?.sheetRow
    );
    setDrawerOpen(false);
  };

  const exportCols: ExportColumn<DailyTaskRecord>[] = [
    { header: 'ID', accessor: (t) => t.id },
    { header: 'Task', accessor: (t) => t.title },
    { header: 'Category', accessor: (t) => t.category },
    { header: 'Priority', accessor: (t) => t.priority },
    { header: 'Status', accessor: (t) => t.status },
    { header: 'Assigned To', accessor: (t) => t.assigned_to },
    { header: 'Due Time', accessor: (t) => t.due_time },
    { header: 'Posted At', accessor: (t) => formatDateTimeDisplay(t.posted_at || t.updated_at) },
    {
      header: 'Completed At',
      accessor: (t) =>
        t.completed_at ? formatDateTimeDisplay(t.completed_at) : '',
    },
    { header: 'Notes', accessor: (t) => t.notes },
  ];

  const completed = tasks.filter((t) => t.status === TaskStatus.Completed).length;
  const pct = tasks.length > 0 ? Math.round((completed / tasks.length) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Progress strip */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Daily workflow completion
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {completed} of {tasks.length} routine tasks completed ({pct}%)
            </p>
          </div>
          <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
            {tasks.filter((t) => t.status === TaskStatus.InProgress).length} in progress
            {' · '}
            {tasks.filter((t) => t.status === TaskStatus.Todo).length} todo
          </div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-sm bg-slate-100">
          <div
            className="h-full rounded-sm bg-blue-700 transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Filter bar & actions */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-md bg-slate-100 p-1">
            {[
              { value: 'ALL', label: `All (${tasks.length})` },
              {
                value: TaskStatus.Todo,
                label: `Todo (${tasks.filter((t) => t.status === TaskStatus.Todo).length})`,
              },
              {
                value: TaskStatus.InProgress,
                label: `Active (${tasks.filter((t) => t.status === TaskStatus.InProgress).length})`,
              },
              {
                value: TaskStatus.Completed,
                label: `Done (${completed})`,
              },
            ].map((tab) => (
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

          <div className="relative min-w-[200px] flex-1 sm:flex-initial">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700"
          >
            <option value="ALL">All Categories</option>
            {Object.values(TaskCategory).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <ExportMenu
            onExportCsv={() => exportToCsv('daily-tasks', exportCols, filtered)}
            onExportExcel={() =>
              exportToExcel('daily-tasks', 'DailyTasks', exportCols, filtered)
            }
            onExportPdf={() =>
              exportToPdf(
                'daily-tasks',
                'IT Team Daily Routine Tasks',
                'GridDesk Workflow Schedule',
                exportCols,
                filtered
              )
            }
          />
          {permissions.canManageTasks && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-md bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              Add Task
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-800">
              No routine tasks found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Add daily server checks, workstation imaging batches, or follow-up priorities.
            </p>
            {permissions.canManageTasks && (
              <button
                type="button"
                onClick={openAdd}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-md bg-blue-700 px-3.5 text-xs font-medium text-white hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add First Task
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <tr>
                  <th className="w-10 px-4 py-3" aria-label="Toggle" />
                  <th className="px-4 py-3">Task</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Assigned To</th>
                  <th className="px-4 py-3">Posted / Completed</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((t) => {
                  const done = t.status === TaskStatus.Completed;
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={!permissions.canManageTasks}
                          onClick={() =>
                            onQuickTaskStatus(
                              t,
                              done ? TaskStatus.Todo : TaskStatus.Completed
                            )
                          }
                          aria-label={
                            done ? `Reopen ${t.title}` : `Complete ${t.title}`
                          }
                          className={`rounded p-1 transition-colors disabled:opacity-40 ${
                            done
                              ? 'text-emerald-700 hover:text-emerald-800'
                              : 'text-slate-400 hover:text-blue-700'
                          }`}
                        >
                          <CheckSquare className="h-4 w-4" />
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div
                          className={`font-medium ${
                            done
                              ? 'text-slate-400 line-through'
                              : 'text-slate-900'
                          }`}
                        >
                          {t.title}
                        </div>
                        {t.notes && (
                          <div className="mt-0.5 max-w-md truncate text-xs text-slate-500">
                            {t.notes}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {t.category}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <PriorityLabel priority={t.priority} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                        {t.assigned_to || 'Unassigned'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                        <div>{formatDateTimeDisplay(t.posted_at || t.updated_at)}</div>
                        {t.status === TaskStatus.Completed && t.completed_at && (
                          <div className="mt-0.5 text-xs font-medium text-emerald-700">
                            Completed {formatDateTimeDisplay(t.completed_at)}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {permissions.canManageTasks ? (
                          <select
                            aria-label={`Status for ${t.title}`}
                            value={t.status}
                            onChange={(e) =>
                              onQuickTaskStatus(t, e.target.value as TaskStatus)
                            }
                            className="h-8 rounded border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800"
                          >
                            {Object.values(TaskStatus).map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <TaskStatusLabel status={t.status} />
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {permissions.canManageTasks && (
                            <button
                              type="button"
                              onClick={() => openEdit(t)}
                              aria-label={`Edit ${t.title}`}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {permissions.canDeleteTasks && (
                            <button
                              type="button"
                              onClick={() => onDeleteTask(t)}
                              aria-label={`Delete ${t.title}`}
                              className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Drawer */}
      <SlideDrawer
        open={drawerOpen}
        title={editing ? 'Edit routine task' : 'Add daily task'}
        subtitle="Writes to the DailyTasks tab in Google Sheets after confirmation."
        onClose={() => setDrawerOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Task title *
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
              placeholder="e.g., Verify morning switch backups across Floor 1-4"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as TaskCategory })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                {Object.values(TaskCategory).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Priority
              </label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm({ ...form, priority: e.target.value as PriorityLevel })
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
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as TaskStatus })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                {Object.values(TaskStatus).map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Due time
              </label>
              <input
                type="text"
                value={form.due_time}
                onChange={(e) => setForm({ ...form, due_time: e.target.value })}
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 font-mono text-sm"
                placeholder="17:00"
              />
            </div>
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
              placeholder="Name"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Notes
            </label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              placeholder="Checklist details, dependencies, handoff notes..."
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
              {editing ? 'Save changes' : 'Create task'}
            </button>
          </div>
        </form>
      </SlideDrawer>
    </div>
  );
}
