import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  DepartmentRecord,
  NetworkNodeRecord,
  NetworkStatus,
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
import { NetworkStatusLabel } from '../StatusText';

interface NetworkHealthViewProps {
  nodes: NetworkNodeRecord[];
  departments: DepartmentRecord[];
  permissions: RolePermissions;
  onSaveNode: (
    data: Omit<NetworkNodeRecord, 'sheetRow' | 'checked_at'>,
    existingRow?: number
  ) => void;
  onDeleteNode: (node: NetworkNodeRecord) => void;
}

export function NetworkHealthView({
  nodes,
  departments,
  permissions,
  onSaveNode,
  onDeleteNode,
}: NetworkHealthViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<NetworkNodeRecord | null>(null);

  const [form, setForm] = useState({
    zone: '',
    department: '',
    status: NetworkStatus.Operational,
    uptime_pct: '99.9',
    latency_ms: '12',
    bandwidth_mbps: '1000',
    packet_loss_pct: '0',
    last_issue: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return nodes.filter((n) => {
      if (statusFilter !== 'ALL' && n.status !== statusFilter) return false;
      if (!q) return true;
      return (
        n.zone.toLowerCase().includes(q) ||
        n.department.toLowerCase().includes(q) ||
        n.last_issue.toLowerCase().includes(q) ||
        n.id.toLowerCase().includes(q)
      );
    });
  }, [nodes, search, statusFilter]);

  const operational = nodes.filter(
    (n) => n.status === NetworkStatus.Operational
  ).length;
  const degraded = nodes.filter((n) => n.status === NetworkStatus.Degraded).length;
  const outages = nodes.filter((n) => n.status === NetworkStatus.Outage).length;
  const avgUptime =
    nodes.length > 0
      ? (nodes.reduce((sum, n) => sum + n.uptime_pct, 0) / nodes.length).toFixed(2)
      : '—';
  const avgLatency =
    nodes.length > 0
      ? Math.round(nodes.reduce((sum, n) => sum + n.latency_ms, 0) / nodes.length)
      : 0;

  const chartData = nodes.map((n) => ({
    name: n.zone.length > 14 ? `${n.zone.slice(0, 14)}…` : n.zone || n.id,
    latency: n.latency_ms,
    loss: n.packet_loss_pct,
  }));

  const openAdd = () => {
    setEditing(null);
    setForm({
      zone: '',
      department: departments[0]?.name ?? '',
      status: NetworkStatus.Operational,
      uptime_pct: '99.9',
      latency_ms: '12',
      bandwidth_mbps: '1000',
      packet_loss_pct: '0',
      last_issue: '',
    });
    setDrawerOpen(true);
  };

  const openEdit = (n: NetworkNodeRecord) => {
    setEditing(n);
    setForm({
      zone: n.zone,
      department: n.department,
      status: n.status,
      uptime_pct: String(n.uptime_pct),
      latency_ms: String(n.latency_ms),
      bandwidth_mbps: String(n.bandwidth_mbps),
      packet_loss_pct: String(n.packet_loss_pct),
      last_issue: n.last_issue,
    });
    setDrawerOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.zone.trim()) return;
    onSaveNode(
      {
        id: editing?.id ?? '',
        zone: form.zone.trim(),
        department: form.department.trim(),
        status: form.status,
        uptime_pct: Math.min(100, Math.max(0, Number(form.uptime_pct) || 0)),
        latency_ms: Math.max(0, Number(form.latency_ms) || 0),
        bandwidth_mbps: Math.max(0, Number(form.bandwidth_mbps) || 0),
        packet_loss_pct: Math.min(
          100,
          Math.max(0, Number(form.packet_loss_pct) || 0)
        ),
        last_issue: form.last_issue.trim(),
      },
      editing?.sheetRow
    );
    setDrawerOpen(false);
  };

  const exportCols: ExportColumn<NetworkNodeRecord>[] = [
    { header: 'ID', accessor: (n) => n.id },
    { header: 'Network Zone', accessor: (n) => n.zone },
    { header: 'Department', accessor: (n) => n.department },
    { header: 'Status', accessor: (n) => n.status },
    { header: 'Uptime %', accessor: (n) => n.uptime_pct },
    { header: 'Latency (ms)', accessor: (n) => n.latency_ms },
    { header: 'Bandwidth (Mbps)', accessor: (n) => n.bandwidth_mbps },
    { header: 'Packet Loss %', accessor: (n) => n.packet_loss_pct },
    { header: 'Last Issue', accessor: (n) => n.last_issue },
    { header: 'Checked At', accessor: (n) => n.checked_at },
  ];

  return (
    <div className="space-y-5">
      {/* Summary KPI strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Operational</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {operational}
          </div>
          <div className="mt-1 text-xs text-slate-500">Healthy zones</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Degraded</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
            {degraded}
          </div>
          <div className="mt-1 text-xs text-slate-500">Needs attention</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Outage</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-red-700 tabular-nums">
            {outages}
          </div>
          <div className="mt-1 text-xs text-slate-500">Active disruption</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">
            Avg Uptime / Latency
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {avgUptime === '—' ? '—' : `${avgUptime}%`}
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            {nodes.length > 0 ? `${avgLatency} ms average` : 'No readings yet'}
          </div>
        </div>
      </div>

      {/* Latency Chart */}
      {chartData.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-slate-900">
            Zone latency overview (ms)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Recorded response times from your NetworkHealth Google Sheet tab
          </p>
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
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
                  dataKey="latency"
                  name="Latency (ms)"
                  fill="#0F172A"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1 sm:flex-initial">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search zone or department..."
              className="h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm"
            />
          </div>
          <select
            aria-label="Filter by network status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            {Object.values(NetworkStatus).map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2.5">
          <ExportMenu
            onExportCsv={() => exportToCsv('network-health', exportCols, filtered)}
            onExportExcel={() =>
              exportToExcel('network-health', 'NetworkHealth', exportCols, filtered)
            }
            onExportPdf={() =>
              exportToPdf(
                'network-health',
                'Network Health & Zone Status Report',
                'GridDesk Operations',
                exportCols,
                filtered
              )
            }
          />
          {permissions.canManageNetwork && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-md bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              Add Zone
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-800">
              No network zones logged
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Add switches, VLANs, or floor access zones to record live uptime and latency readings.
            </p>
            {permissions.canManageNetwork && (
              <button
                type="button"
                onClick={openAdd}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-md bg-blue-700 px-3.5 text-xs font-medium text-white hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add First Zone
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-3">Network Zone</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Uptime</th>
                  <th className="px-4 py-3 text-right">Latency</th>
                  <th className="px-4 py-3 text-right">Bandwidth</th>
                  <th className="px-4 py-3 text-right">Loss</th>
                  <th className="px-4 py-3">Last Issue</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((n) => (
                  <tr key={n.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{n.zone}</div>
                      <div className="mt-0.5 font-mono text-xs text-slate-500">
                        {n.id}
                        {n.checked_at ? ` · Checked ${n.checked_at}` : ''}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                      {n.department || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <NetworkStatusLabel status={n.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-900 tabular-nums">
                      {n.uptime_pct.toFixed(2)}%
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-900 tabular-nums">
                      {n.latency_ms} ms
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                      {n.bandwidth_mbps} Mbps
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                      {n.packet_loss_pct}%
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-600">
                      {n.last_issue || 'None reported'}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {permissions.canManageNetwork && (
                          <button
                            type="button"
                            onClick={() => openEdit(n)}
                            aria-label={`Update ${n.zone}`}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {permissions.canDeleteNetwork && (
                          <button
                            type="button"
                            onClick={() => onDeleteNode(n)}
                            aria-label={`Delete ${n.zone}`}
                            className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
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

      {/* Add / Edit Network Node Drawer */}
      <SlideDrawer
        open={drawerOpen}
        title={editing ? 'Log network health check' : 'Add network zone'}
        subtitle="Writes to the NetworkHealth tab in Google Sheets after confirmation."
        onClose={() => setDrawerOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Zone / VLAN name *
            </label>
            <input
              type="text"
              required
              value={form.zone}
              onChange={(e) => setForm({ ...form, zone: e.target.value })}
              className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
              placeholder="e.g., Core Switch - Floor 3"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Department
              </label>
              <input
                list="dept-options-net"
                value={form.department}
                onChange={(e) =>
                  setForm({ ...form, department: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                placeholder="Department or Shared"
              />
              <datalist id="dept-options-net">
                {departments.map((d) => (
                  <option key={d.id} value={d.name} />
                ))}
                <option value="Core / All Departments" />
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Health status
              </label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as NetworkStatus })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                {Object.values(NetworkStatus).map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Uptime (%)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                max={100}
                value={form.uptime_pct}
                onChange={(e) =>
                  setForm({ ...form, uptime_pct: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Latency (ms)
              </label>
              <input
                type="number"
                min={0}
                value={form.latency_ms}
                onChange={(e) =>
                  setForm({ ...form, latency_ms: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 font-mono text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Bandwidth (Mbps)
              </label>
              <input
                type="number"
                min={0}
                value={form.bandwidth_mbps}
                onChange={(e) =>
                  setForm({ ...form, bandwidth_mbps: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Packet loss (%)
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={form.packet_loss_pct}
                onChange={(e) =>
                  setForm({ ...form, packet_loss_pct: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 font-mono text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Latest issue / check notes
            </label>
            <textarea
              rows={3}
              value={form.last_issue}
              onChange={(e) =>
                setForm({ ...form, last_issue: e.target.value })
              }
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              placeholder="Any packet drop spikes, switch port swaps, or maintenance notes..."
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
              {editing ? 'Save check' : 'Add zone'}
            </button>
          </div>
        </form>
      </SlideDrawer>
    </div>
  );
}
