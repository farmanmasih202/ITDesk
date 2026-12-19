import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  ArrowRight,
  CheckSquare,
  Plus,
} from 'lucide-react';
import {
  ComplaintRecord,
  ComplaintStatus,
  DailyTaskRecord,
  ITOpsDatabase,
  NavSection,
  NetworkStatus,
  PriorityLevel,
  RolePermissions,
  TaskStatus,
} from '../../types/itOps';
import {
  NetworkStatusLabel,
  PriorityLabel,
  TaskStatusLabel,
} from '../StatusText';

interface OverviewViewProps {
  db: ITOpsDatabase;
  permissions: RolePermissions;
  onNavigate: (section: NavSection) => void;
  onQuickAddComplaint: () => void;
  onQuickAddDepartment: () => void;
  onQuickTaskStatusChange: (task: DailyTaskRecord, next: TaskStatus) => void;
  onQuickComplaintStatusChange: (
    complaint: ComplaintRecord,
    next: ComplaintStatus
  ) => void;
}

export function OverviewView({
  db,
  permissions,
  onNavigate,
  onQuickAddComplaint,
  onQuickAddDepartment,
  onQuickTaskStatusChange,
  onQuickComplaintStatusChange,
}: OverviewViewProps) {
  const knownDeptKeys = new Set(
    db.departments.map((d) => d.name.trim().toLowerCase())
  );
  const unmatchedSystemsCount = db.systems.filter((sys) => {
    const key = sys.department.trim().toLowerCase();
    return key.length > 0 && !knownDeptKeys.has(key);
  }).length;

  const deptChartData = db.departments.map((d) => ({
    name: d.code || (d.name.length > 10 ? `${d.name.slice(0, 10)}…` : d.name),
    fullName: d.name,
    assigned: d.assigned_systems,
    target: d.target_systems || d.assigned_systems,
  }));

  const totalAssignedSystems =
    db.departments.reduce((sum, d) => sum + d.assigned_systems, 0) +
    unmatchedSystemsCount;

  const openComplaints = db.complaints.filter(
    (c) =>
      c.status === ComplaintStatus.Open ||
      c.status === ComplaintStatus.InProgress ||
      c.status === ComplaintStatus.PendingParts
  );
  const criticalOpenCount = openComplaints.filter(
    (c) => c.priority === PriorityLevel.Critical
  ).length;

  const completedTasksCount = db.dailyTasks.filter(
    (t) => t.status === TaskStatus.Completed
  ).length;

  const operationalNodes = db.networkNodes.filter(
    (n) => n.status === NetworkStatus.Operational
  ).length;
  const avgLatency =
    db.networkNodes.length > 0
      ? Math.round(
          db.networkNodes.reduce((sum, n) => sum + n.latency_ms, 0) /
            db.networkNodes.length
        )
      : 0;

  const priorityComplaints = [...openComplaints]
    .sort((a, b) => {
      const rank: Record<PriorityLevel, number> = {
        [PriorityLevel.Critical]: 0,
        [PriorityLevel.High]: 1,
        [PriorityLevel.Medium]: 2,
        [PriorityLevel.Low]: 3,
      };
      return rank[a.priority] - rank[b.priority];
    })
    .slice(0, 6);

  const statusBreakdown = [
    {
      label: 'Open',
      count: db.complaints.filter((c) => c.status === ComplaintStatus.Open).length,
      color: '#DC2626',
    },
    {
      label: 'In Progress',
      count: db.complaints.filter((c) => c.status === ComplaintStatus.InProgress)
        .length,
      color: '#1D4ED8',
    },
    {
      label: 'Pending',
      count: db.complaints.filter((c) => c.status === ComplaintStatus.PendingParts)
        .length,
      color: '#D97706',
    },
    {
      label: 'Resolved',
      count: db.complaints.filter(
        (c) =>
          c.status === ComplaintStatus.Resolved ||
          c.status === ComplaintStatus.Closed
      ).length,
      color: '#16A34A',
    },
  ];

  const todayTasks = [...db.dailyTasks]
    .sort((a, b) => {
      const sRank = {
        [TaskStatus.InProgress]: 0,
        [TaskStatus.Todo]: 1,
        [TaskStatus.Completed]: 2,
      };
      return sRank[a.status] - sRank[b.status];
    })
    .slice(0, 6);

  const isEmptySheet =
    db.departments.length === 0 &&
    db.complaints.length === 0 &&
    db.systems.length === 0 &&
    db.dailyTasks.length === 0 &&
    db.networkNodes.length === 0;

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Assigned Computer Systems
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {totalAssignedSystems}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Across {db.departments.length} department{db.departments.length === 1 ? '' : 's'}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Active Complaints
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {openComplaints.length}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {criticalOpenCount > 0 ? (
              <span className="font-semibold text-red-700">
                {criticalOpenCount} critical
              </span>
            ) : (
              '0 critical'
            )}
            {' · '}
            {db.complaints.length} total tickets
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Daily Routine Progress
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {completedTasksCount}
            <span className="text-lg font-normal text-slate-400">
              /{db.dailyTasks.length}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {db.dailyTasks.length > 0
              ? `${Math.round((completedTasksCount / db.dailyTasks.length) * 100)}% completed today`
              : 'No tasks scheduled yet'}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Network Health Zones
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {operationalNodes}
            <span className="text-lg font-normal text-slate-400">
              /{db.networkNodes.length}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {db.networkNodes.length > 0
              ? `Operational · ${avgLatency} ms avg latency`
              : 'No network zones logged'}
          </div>
        </div>
      </div>

      {/* First-run empty banner when sheet has no data rows yet */}
      {isEmptySheet && (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            Your Google Worksheet is connected and ready
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
            No operational records exist yet. Start by adding your first department with its assigned computer system count, or log an IT complaint to populate the dashboard live.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {permissions.canManageDepartments && (
              <button
                type="button"
                onClick={onQuickAddDepartment}
                className="inline-flex h-10 items-center gap-2 rounded-md bg-blue-700 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-800"
              >
                <Plus className="h-4 w-4" />
                Add First Department
              </button>
            )}
            {permissions.canCreateComplaints && (
              <button
                type="button"
                onClick={onQuickAddComplaint}
                className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
              >
                <Plus className="h-4 w-4" />
                Log First Complaint
              </button>
            )}
          </div>
        </div>
      )}

      {/* Charts row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Computer systems by department */}
        <section className="rounded-lg border border-slate-200 bg-white p-6 lg:col-span-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Computer systems assigned by department
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Assigned inventory compared against departmental target allocation
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('departments')}
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-blue-700 hover:text-blue-800"
            >
              Manage
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {deptChartData.length === 0 ? (
            <div className="mt-6 flex h-60 items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500">
              Add departments to visualize computer system assignments.
            </div>
          ) : (
            <div className="mt-5 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={deptChartData}
                  margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#475569', fontSize: 12 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#F1F5F9' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #CBD5E1',
                      borderRadius: '6px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="assigned"
                    name="Assigned Systems"
                    fill="#1D4ED8"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={42}
                  />
                  <Bar
                    dataKey="target"
                    name="Target Allocation"
                    fill="#CBD5E1"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={42}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Complaints by status breakdown */}
        <section className="rounded-lg border border-slate-200 bg-white p-6 lg:col-span-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Complaint queue summary
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Current ticket distribution by status
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('complaints')}
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-blue-700 hover:text-blue-800"
            >
              Tickets
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-6 space-y-4">
            {statusBreakdown.map((item) => {
              const pct =
                db.complaints.length > 0
                  ? Math.round((item.count / db.complaints.length) * 100)
                  : 0;
              return (
                <div key={item.label}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{item.label}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {item.count} · {pct}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-slate-100">
                    <div
                      className="h-full rounded-sm transition-all duration-200"
                      style={{ width: `${pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 border-t border-slate-100 pt-4">
            <h3 className="text-xs font-semibold text-slate-700">
              Network zones status
            </h3>
            {db.networkNodes.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No zones recorded yet.</p>
            ) : (
              <ul className="mt-2.5 divide-y divide-slate-100">
                {db.networkNodes.slice(0, 4).map((node) => (
                  <li
                    key={node.id}
                    className="flex items-center justify-between gap-2 py-2 text-xs"
                  >
                    <span className="truncate font-medium text-slate-800">
                      {node.zone || node.department}
                    </span>
                    <NetworkStatusLabel status={node.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Actionable queues: Priority Complaints & Daily Routine Tasks */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Priority complaints */}
        <section className="rounded-lg border border-slate-200 bg-white lg:col-span-7">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Priority complaints queue
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Open tickets ordered by urgency
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('complaints')}
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-blue-700 hover:text-blue-800"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {priorityComplaints.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No active complaints pending action.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5">Issue</th>
                    <th className="px-4 py-2.5">Department</th>
                    <th className="px-4 py-2.5">Priority</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {priorityComplaints.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">{c.title}</div>
                        <div className="mt-0.5 font-mono text-xs text-slate-500">
                          {c.id} · {c.category}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {c.department || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <PriorityLabel priority={c.priority} />
                      </td>
                      <td className="px-4 py-3">
                        {permissions.canEditComplaints ? (
                          <select
                            aria-label={`Update status for ${c.title}`}
                            value={c.status}
                            onChange={(e) =>
                              onQuickComplaintStatusChange(
                                c,
                                e.target.value as ComplaintStatus
                              )
                            }
                            className="h-8 rounded border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800"
                          >
                            {Object.values(ComplaintStatus).map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs text-slate-700">{c.status}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Daily routine checklist */}
        <section className="rounded-lg border border-slate-200 bg-white lg:col-span-5">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Today&apos;s routine tasks
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Daily IT team workflow checklist
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-blue-700 hover:text-blue-800"
            >
              All tasks
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {todayTasks.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No routine tasks added yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {todayTasks.map((task) => {
                const done = task.status === TaskStatus.Completed;
                return (
                  <li
                    key={task.id}
                    className="flex items-start justify-between gap-3 px-6 py-3.5 hover:bg-slate-50/70"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        disabled={!permissions.canManageTasks}
                        onClick={() =>
                          onQuickTaskStatusChange(
                            task,
                            done ? TaskStatus.Todo : TaskStatus.Completed
                          )
                        }
                        aria-label={
                          done
                            ? `Reopen task ${task.title}`
                            : `Mark task ${task.title} complete`
                        }
                        className={`mt-0.5 shrink-0 rounded p-0.5 transition-colors disabled:opacity-40 ${
                          done
                            ? 'text-emerald-700 hover:text-emerald-800'
                            : 'text-slate-400 hover:text-blue-700'
                        }`}
                      >
                        <CheckSquare className="h-4.5 w-4.5" />
                      </button>
                      <div className="min-w-0">
                        <div
                          className={`truncate text-sm font-medium ${
                            done
                              ? 'text-slate-400 line-through'
                              : 'text-slate-900'
                          }`}
                        >
                          {task.title}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {task.category}
                          {task.due_time ? ` · Due ${task.due_time}` : ''}
                          {task.assigned_to ? ` · ${task.assigned_to}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 pt-0.5">
                      <TaskStatusLabel status={task.status} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
