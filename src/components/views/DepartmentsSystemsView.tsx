import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  DepartmentRecord,
  DepartmentStatus,
  RolePermissions,
  SystemPrepStatus,
  SystemRecord,
} from '../../types/itOps';
import {
  ExportColumn,
  exportToCsv,
  exportToExcel,
  exportToPdf,
} from '../../utils/exportData';
import { ExportMenu } from '../ExportMenu';
import { SlideDrawer } from '../SlideDrawer';
import { DeptStatusLabel, SystemStatusLabel } from '../StatusText';

interface DepartmentsSystemsViewProps {
  departments: DepartmentRecord[];
  systems: SystemRecord[];
  permissions: RolePermissions;
  initialTab?: 'departments' | 'systems';
  openNewDepartmentSignal?: number;
  onSaveDepartment: (
    data: Omit<DepartmentRecord, 'sheetRow' | 'updated_at'>,
    existingRow?: number
  ) => void;
  onDeleteDepartment: (dept: DepartmentRecord) => void;
  onSaveSystem: (
    data: Omit<SystemRecord, 'sheetRow' | 'updated_at'>,
    existingRow?: number
  ) => void;
  onQuickSystemStatus: (sys: SystemRecord, next: SystemPrepStatus) => void;
  onDeleteSystem: (sys: SystemRecord) => void;
}

export function DepartmentsSystemsView({
  departments,
  systems,
  permissions,
  initialTab = 'departments',
  openNewDepartmentSignal = 0,
  onSaveDepartment,
  onDeleteDepartment,
  onSaveSystem,
  onQuickSystemStatus,
  onDeleteSystem,
}: DepartmentsSystemsViewProps) {
  const [subTab, setSubTab] = useState<'departments' | 'systems'>(initialTab);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Drawer states
  const [deptDrawerOpen, setDeptDrawerOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<DepartmentRecord | null>(null);
  const [deptForm, setDeptForm] = useState({
    id: '',
    name: '',
    code: '',
    manager: '',
    assigned_systems: '0',
    target_systems: '0',
    network_zone: '',
    status: DepartmentStatus.Active,
    notes: '',
  });

  const [sysDrawerOpen, setSysDrawerOpen] = useState(false);
  const [editingSys, setEditingSys] = useState<SystemRecord | null>(null);
  const [sysForm, setSysForm] = useState({
    id: '',
    asset_tag: '',
    department: '',
    hostname: '',
    model: '',
    assigned_to: '',
    prep_status: SystemPrepStatus.InQueue,
    ip_address: '',
    notes: '',
  });

  // Track external open trigger
  const [lastSignal, setLastSignal] = useState(0);
  if (openNewDepartmentSignal !== lastSignal && openNewDepartmentSignal > 0) {
    setLastSignal(openNewDepartmentSignal);
    setSubTab('departments');
    setEditingDept(null);
    setDeptForm({
      id: '',
      name: '',
      code: '',
      manager: '',
      assigned_systems: '0',
      target_systems: '0',
      network_zone: '',
      status: DepartmentStatus.Active,
      notes: '',
    });
    setDeptDrawerOpen(true);
  }


  const filteredDepartments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return departments.filter((d) => {
      if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        d.manager.toLowerCase().includes(q) ||
        d.network_zone.toLowerCase().includes(q) ||
        d.id.toLowerCase().includes(q)
      );
    });
  }, [departments, search, statusFilter]);

  const filteredSystems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return systems.filter((s) => {
      if (deptFilter !== 'ALL' && s.department !== deptFilter) return false;
      if (statusFilter !== 'ALL' && s.prep_status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.asset_tag.toLowerCase().includes(q) ||
        s.hostname.toLowerCase().includes(q) ||
        s.model.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.assigned_to.toLowerCase().includes(q) ||
        s.ip_address.toLowerCase().includes(q)
      );
    });
  }, [systems, search, deptFilter, statusFilter]);

  const openAddDept = () => {
    setEditingDept(null);
    setDeptForm({
      id: '',
      name: '',
      code: '',
      manager: '',
      assigned_systems: '0',
      target_systems: '0',
      network_zone: '',
      status: DepartmentStatus.Active,
      notes: '',
    });
    setDeptDrawerOpen(true);
  };

  const openEditDept = (d: DepartmentRecord) => {
    setEditingDept(d);
    setDeptForm({
      id: d.id,
      name: d.name,
      code: d.code,
      manager: d.manager,
      assigned_systems: String(d.assigned_systems),
      target_systems: String(d.target_systems),
      network_zone: d.network_zone,
      status: d.status,
      notes: d.notes,
    });
    setDeptDrawerOpen(true);
  };

  const openAddSys = () => {
    setEditingSys(null);
    setSysForm({
      id: '',
      asset_tag: '',
      department: departments[0]?.name ?? '',
      hostname: '',
      model: '',
      assigned_to: '',
      prep_status: SystemPrepStatus.InQueue,
      ip_address: '',
      notes: '',
    });
    setSysDrawerOpen(true);
  };

  const openEditSys = (s: SystemRecord) => {
    setEditingSys(s);
    setSysForm({
      id: s.id,
      asset_tag: s.asset_tag,
      department: s.department,
      hostname: s.hostname,
      model: s.model,
      assigned_to: s.assigned_to,
      prep_status: s.prep_status,
      ip_address: s.ip_address,
      notes: s.notes,
    });
    setSysDrawerOpen(true);
  };

  const deptExportCols: ExportColumn<DepartmentRecord>[] = [
    { header: 'ID', accessor: (d) => d.id },
    { header: 'Department', accessor: (d) => d.name },
    { header: 'Code', accessor: (d) => d.code },
    { header: 'Manager', accessor: (d) => d.manager },
    { header: 'Assigned Systems', accessor: (d) => d.assigned_systems },
    { header: 'Target Systems', accessor: (d) => d.target_systems },
    { header: 'Network Zone', accessor: (d) => d.network_zone },
    { header: 'Status', accessor: (d) => d.status },
    { header: 'Updated', accessor: (d) => d.updated_at },
  ];

  const sysExportCols: ExportColumn<SystemRecord>[] = [
    { header: 'ID', accessor: (s) => s.id },
    { header: 'Asset Tag', accessor: (s) => s.asset_tag },
    { header: 'Department', accessor: (s) => s.department },
    { header: 'Hostname', accessor: (s) => s.hostname },
    { header: 'Model', accessor: (s) => s.model },
    { header: 'Assigned To', accessor: (s) => s.assigned_to },
    { header: 'Prep Status', accessor: (s) => s.prep_status },
    { header: 'IP Address', accessor: (s) => s.ip_address },
    { header: 'Updated', accessor: (s) => s.updated_at },
  ];

  const submitDept = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptForm.name.trim()) return;
    onSaveDepartment(
      {
        id: editingDept?.id ?? '',
        name: deptForm.name.trim(),
        code: deptForm.code.trim().toUpperCase(),
        manager: deptForm.manager.trim(),
        assigned_systems: Math.max(0, Number(deptForm.assigned_systems) || 0),
        target_systems: Math.max(0, Number(deptForm.target_systems) || 0),
        network_zone: deptForm.network_zone.trim(),
        status: deptForm.status,
        notes: deptForm.notes.trim(),
      },
      editingDept?.sheetRow
    );
    setDeptDrawerOpen(false);
  };

  const submitSys = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sysForm.asset_tag.trim() && !sysForm.hostname.trim()) return;
    onSaveSystem(
      {
        id: editingSys?.id ?? '',
        asset_tag: sysForm.asset_tag.trim(),
        department: sysForm.department.trim(),
        hostname: sysForm.hostname.trim(),
        model: sysForm.model.trim(),
        assigned_to: sysForm.assigned_to.trim(),
        prep_status: sysForm.prep_status,
        ip_address: sysForm.ip_address.trim(),
        notes: sysForm.notes.trim(),
      },
      editingSys?.sheetRow
    );
    setSysDrawerOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented sub-tab */}
          <div className="inline-flex rounded-md bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setSubTab('departments');
                setStatusFilter('ALL');
              }}
              className={`h-8 whitespace-nowrap rounded px-3 text-xs font-medium transition-colors ${
                subTab === 'departments'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Departments ({departments.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('systems');
                setStatusFilter('ALL');
              }}
              className={`h-8 whitespace-nowrap rounded px-3 text-xs font-medium transition-colors ${
                subTab === 'systems'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Computer Systems ({systems.length})
            </button>
          </div>

          {/* Search */}
          <div className="relative min-w-[220px] flex-1 sm:flex-initial">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                subTab === 'departments'
                  ? 'Search departments...'
                  : 'Search asset tag, host, user...'
              }
              className="h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
            />
          </div>

          {subTab === 'systems' && (
            <select
              aria-label="Filter by department"
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700"
            >
              <option value="ALL">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            {(subTab === 'departments'
              ? Object.values(DepartmentStatus)
              : Object.values(SystemPrepStatus)
            ).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <ExportMenu
            onExportCsv={() =>
              subTab === 'departments'
                ? exportToCsv('departments', deptExportCols, filteredDepartments)
                : exportToCsv('computer-systems', sysExportCols, filteredSystems)
            }
            onExportExcel={() =>
              subTab === 'departments'
                ? exportToExcel('departments', 'Departments', deptExportCols, filteredDepartments)
                : exportToExcel('computer-systems', 'Systems', sysExportCols, filteredSystems)
            }
            onExportPdf={() =>
              subTab === 'departments'
                ? exportToPdf(
                    'departments',
                    'Departments & Assigned Computer Systems',
                    'GridDesk Inventory Report',
                    deptExportCols,
                    filteredDepartments
                  )
                : exportToPdf(
                    'computer-systems',
                    'Computer Systems Preparation & Inventory',
                    'GridDesk Asset Report',
                    sysExportCols,
                    filteredSystems
                  )
            }
          />
          {subTab === 'departments' && permissions.canManageDepartments && (
            <button
              type="button"
              onClick={openAddDept}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-md bg-blue-700 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              Add Department
            </button>
          )}
          {subTab === 'systems' && permissions.canManageSystems && (
            <button
              type="button"
              onClick={openAddSys}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-md bg-blue-700 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              Add System
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {subTab === 'departments' ? (
          filteredDepartments.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-800">
                No departments match your view
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Add a new department to start tracking assigned computer systems.
              </p>
              {permissions.canManageDepartments && (
                <button
                  type="button"
                  onClick={openAddDept}
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-md bg-blue-700 px-3.5 text-xs font-medium text-white hover:bg-blue-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Department
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Department</th>
                    <th className="px-4 py-3">Manager</th>
                    <th className="px-4 py-3 text-right">Assigned Systems</th>
                    <th className="px-4 py-3 text-right">Target</th>
                    <th className="px-4 py-3">Network Zone</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDepartments.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">{d.name}</div>
                        <div className="mt-0.5 font-mono text-xs text-slate-500">
                          {d.id}
                          {d.code ? ` · ${d.code}` : ''}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                        {d.manager || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {d.assigned_systems}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {d.target_systems}
                      </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                          {d.network_zone || '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <DeptStatusLabel status={d.status} />
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {permissions.canManageDepartments && (
                              <button
                                type="button"
                                onClick={() => openEditDept(d)}
                                aria-label={`Edit ${d.name}`}
                                className="rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-blue-700"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {permissions.canDeleteDepartments && (
                              <button
                                type="button"
                                onClick={() => onDeleteDepartment(d)}
                                aria-label={`Delete ${d.name}`}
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
          )
        ) : filteredSystems.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-800">
              No computer systems found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Track individual workstations being imaged, configured, or deployed to departments.
            </p>
            {permissions.canManageSystems && (
              <button
                type="button"
                onClick={openAddSys}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-md bg-blue-700 px-3.5 text-xs font-medium text-white hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Computer System
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-3">Asset / Hostname</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Model</th>
                  <th className="px-4 py-3">Assigned To</th>
                  <th className="px-4 py-3">IP Address</th>
                  <th className="px-4 py-3">Prep Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSystems.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="font-mono text-xs font-semibold text-slate-900">
                        {s.asset_tag || s.id}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {s.hostname || 'No hostname'}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                      {s.department || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      {s.model || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      {s.assigned_to || 'Unassigned'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                      {s.ip_address || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {permissions.canManageSystems ? (
                        <select
                          aria-label={`Prep status for ${s.asset_tag || s.hostname}`}
                          value={s.prep_status}
                          onChange={(e) =>
                            onQuickSystemStatus(
                              s,
                              e.target.value as SystemPrepStatus
                            )
                          }
                          className="h-8 rounded border border-slate-300 bg-white px-2 text-xs font-medium text-slate-800"
                        >
                          {Object.values(SystemPrepStatus).map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <SystemStatusLabel status={s.prep_status} />
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {permissions.canManageSystems && (
                          <button
                            type="button"
                            onClick={() => openEditSys(s)}
                            aria-label={`Edit ${s.asset_tag}`}
                            className="rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-blue-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {permissions.canDeleteSystems && (
                          <button
                            type="button"
                            onClick={() => onDeleteSystem(s)}
                            aria-label={`Delete ${s.asset_tag}`}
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

      {/* Add / Edit Department Drawer */}
      <SlideDrawer
        open={deptDrawerOpen}
        title={editingDept ? 'Edit department' : 'Add department'}
        subtitle="Changes write to the Departments tab in Google Sheets after confirmation."
        onClose={() => setDeptDrawerOpen(false)}
      >
        <form onSubmit={submitDept} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">
                Department name *
              </label>
              <input
                type="text"
                required
                value={deptForm.name}
                onChange={(e) =>
                  setDeptForm({ ...deptForm, name: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                placeholder="e.g., Finance"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Short code
              </label>
              <input
                type="text"
                value={deptForm.code}
                onChange={(e) =>
                  setDeptForm({ ...deptForm, code: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 font-mono text-sm uppercase"
                placeholder="FIN"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Assigned computer systems
              </label>
              <input
                type="number"
                min={0}
                value={deptForm.assigned_systems}
                onChange={(e) =>
                  setDeptForm({ ...deptForm, assigned_systems: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 font-mono text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Target system count
              </label>
              <input
                type="number"
                min={0}
                value={deptForm.target_systems}
                onChange={(e) =>
                  setDeptForm({ ...deptForm, target_systems: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 font-mono text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Department manager
              </label>
              <input
                type="text"
                value={deptForm.manager}
                onChange={(e) =>
                  setDeptForm({ ...deptForm, manager: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                placeholder="Full name"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Network zone / VLAN
              </label>
              <input
                type="text"
                value={deptForm.network_zone}
                onChange={(e) =>
                  setDeptForm({ ...deptForm, network_zone: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                placeholder="e.g., VLAN-20 Floor 2"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Status
            </label>
            <select
              value={deptForm.status}
              onChange={(e) =>
                setDeptForm({
                  ...deptForm,
                  status: e.target.value as DepartmentStatus,
                })
              }
              className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
            >
              {Object.values(DepartmentStatus).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Notes
            </label>
            <textarea
              rows={3}
              value={deptForm.notes}
              onChange={(e) =>
                setDeptForm({ ...deptForm, notes: e.target.value })
              }
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              placeholder="Hardware standard, floor location, special software needs..."
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setDeptDrawerOpen(false)}
              className="h-10 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 rounded-md bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800"
            >
              {editingDept ? 'Save changes' : 'Add department'}
            </button>
          </div>
        </form>
      </SlideDrawer>

      {/* Add / Edit Computer System Drawer */}
      <SlideDrawer
        open={sysDrawerOpen}
        title={editingSys ? 'Edit computer system' : 'Add computer system'}
        subtitle="Assigning or reassigning a system automatically updates that department's Assigned Computer Systems count."
        onClose={() => setSysDrawerOpen(false)}
      >
        <form onSubmit={submitSys} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Asset tag *
              </label>
              <input
                type="text"
                required
                value={sysForm.asset_tag}
                onChange={(e) =>
                  setSysForm({ ...sysForm, asset_tag: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 font-mono text-sm"
                placeholder="IT-PC-0142"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Hostname
              </label>
              <input
                type="text"
                value={sysForm.hostname}
                onChange={(e) =>
                  setSysForm({ ...sysForm, hostname: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 font-mono text-sm"
                placeholder="FIN-WS-014"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Department
              </label>
              <input
                list="dept-options-sys"
                value={sysForm.department}
                onChange={(e) =>
                  setSysForm({ ...sysForm, department: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                placeholder="Select or type department"
              />
              <datalist id="dept-options-sys">
                {departments.map((d) => (
                  <option key={d.id} value={d.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Preparation status
              </label>
              <select
                value={sysForm.prep_status}
                onChange={(e) =>
                  setSysForm({
                    ...sysForm,
                    prep_status: e.target.value as SystemPrepStatus,
                  })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                {Object.values(SystemPrepStatus).map((st) => (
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
                Hardware model
              </label>
              <input
                type="text"
                value={sysForm.model}
                onChange={(e) =>
                  setSysForm({ ...sysForm, model: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
                placeholder="e.g., Dell OptiPlex 7010"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                IP address
              </label>
              <input
                type="text"
                value={sysForm.ip_address}
                onChange={(e) =>
                  setSysForm({ ...sysForm, ip_address: e.target.value })
                }
                className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 font-mono text-sm"
                placeholder="10.20.4.18"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Assigned user
            </label>
            <input
              type="text"
              value={sysForm.assigned_to}
              onChange={(e) =>
                setSysForm({ ...sysForm, assigned_to: e.target.value })
              }
              className="mt-1 h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
              placeholder="Employee name or Unassigned"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Notes
            </label>
            <textarea
              rows={3}
              value={sysForm.notes}
              onChange={(e) =>
                setSysForm({ ...sysForm, notes: e.target.value })
              }
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              placeholder="Imaging profile, installed software, warranty date..."
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setSysDrawerOpen(false)}
              className="h-10 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 rounded-md bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800"
            >
              {editingSys ? 'Save changes' : 'Add system'}
            </button>
          </div>
        </form>
      </SlideDrawer>
    </div>
  );
}
