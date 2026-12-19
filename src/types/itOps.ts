export enum UserRole {
  Admin = 'Admin',
  ITLead = 'IT Lead',
  Technician = 'Technician',
  Viewer = 'Viewer',
}

export enum SheetTab {
  Departments = 'Departments',
  Complaints = 'Complaints',
  Systems = 'Systems',
  DailyTasks = 'DailyTasks',
  NetworkHealth = 'NetworkHealth',
  TeamRoles = 'TeamRoles',
}

export enum ComplaintCategory {
  Hardware = 'Hardware',
  Network = 'Network',
  Software = 'Software',
  Access = 'Access',
  Other = 'Other',
}

export enum PriorityLevel {
  Critical = 'Critical',
  High = 'High',
  Medium = 'Medium',
  Low = 'Low',
}

export enum ComplaintStatus {
  Open = 'Open',
  InProgress = 'In Progress',
  PendingParts = 'Pending Parts',
  Resolved = 'Resolved',
  Closed = 'Closed',
}

export enum SystemPrepStatus {
  InQueue = 'In Queue',
  Imaging = 'Imaging',
  Configured = 'Configured',
  Testing = 'Testing',
  Deployed = 'Deployed',
  Maintenance = 'Maintenance',
}

export enum TaskCategory {
  Routine = 'Routine',
  HardwarePrep = 'Hardware Prep',
  NetworkCheck = 'Network Check',
  ComplaintFollowUp = 'Complaint Follow-up',
  Maintenance = 'Maintenance',
}

export enum TaskStatus {
  Todo = 'Todo',
  InProgress = 'In Progress',
  Completed = 'Completed',
}

export enum NetworkStatus {
  Operational = 'Operational',
  Degraded = 'Degraded',
  Outage = 'Outage',
}

export enum DepartmentStatus {
  Active = 'Active',
  Onboarding = 'Onboarding',
  Maintenance = 'Maintenance',
}

export type NavSection =
  | 'overview'
  | 'departments'
  | 'complaints'
  | 'tasks'
  | 'network'
  | 'team';

export interface SheetRowMeta {
  /** 1-based row index in Google Sheets (row 1 is headers, data starts at row 2) */
  sheetRow: number;
}

export interface DepartmentRecord extends SheetRowMeta {
  id: string;
  name: string;
  code: string;
  manager: string;
  assigned_systems: number;
  target_systems: number;
  network_zone: string;
  status: DepartmentStatus;
  notes: string;
  updated_at: string;
}

export interface ComplaintRecord extends SheetRowMeta {
  id: string;
  title: string;
  department: string;
  category: ComplaintCategory;
  priority: PriorityLevel;
  status: ComplaintStatus;
  reporter: string;
  assigned_to: string;
  reported_at: string;
  updated_at: string;
  resolution_notes: string;
  resolution_time: string;
}

export interface SystemRecord extends SheetRowMeta {
  id: string;
  asset_tag: string;
  department: string;
  hostname: string;
  model: string;
  assigned_to: string;
  prep_status: SystemPrepStatus;
  ip_address: string;
  notes: string;
  updated_at: string;
}

export interface DailyTaskRecord extends SheetRowMeta {
  id: string;
  title: string;
  category: TaskCategory;
  priority: PriorityLevel;
  status: TaskStatus;
  assigned_to: string;
  due_time: string;
  notes: string;
  updated_at: string;
  posted_at: string;
  completed_at: string;
}

export interface NetworkNodeRecord extends SheetRowMeta {
  id: string;
  zone: string;
  department: string;
  status: NetworkStatus;
  uptime_pct: number;
  latency_ms: number;
  bandwidth_mbps: number;
  packet_loss_pct: number;
  last_issue: string;
  checked_at: string;
}

export interface TeamRoleRecord extends SheetRowMeta {
  email: string;
  name: string;
  role: UserRole;
  department: string;
  active: boolean;
  updated_at: string;
}

export interface ITOpsDatabase {
  departments: DepartmentRecord[];
  complaints: ComplaintRecord[];
  systems: SystemRecord[];
  dailyTasks: DailyTaskRecord[];
  networkNodes: NetworkNodeRecord[];
  teamRoles: TeamRoleRecord[];
}

export interface SpreadsheetInfo {
  id: string;
  title: string;
  url: string;
  existingTabs: string[];
  missingTabs: SheetTab[];
}

export interface DriveSpreadsheetFile {
  id: string;
  name: string;
  modifiedTime?: string;
}

export const SHEET_HEADERS: Record<SheetTab, string[]> = {
  [SheetTab.Departments]: [
    'id',
    'name',
    'code',
    'manager',
    'assigned_systems',
    'target_systems',
    'network_zone',
    'status',
    'notes',
    'updated_at',
  ],
  [SheetTab.Complaints]: [
    'id',
    'title',
    'department',
    'category',
    'priority',
    'status',
    'reporter',
    'assigned_to',
    'reported_at',
    'updated_at',
    'resolution_notes',
    'resolution_time',
  ],
  [SheetTab.Systems]: [
    'id',
    'asset_tag',
    'department',
    'hostname',
    'model',
    'assigned_to',
    'prep_status',
    'ip_address',
    'notes',
    'updated_at',
  ],
  [SheetTab.DailyTasks]: [
    'id',
    'title',
    'category',
    'priority',
    'status',
    'assigned_to',
    'due_time',
    'notes',
    'updated_at',
    'posted_at',
    'completed_at',
  ],
  [SheetTab.NetworkHealth]: [
    'id',
    'zone',
    'department',
    'status',
    'uptime_pct',
    'latency_ms',
    'bandwidth_mbps',
    'packet_loss_pct',
    'last_issue',
    'checked_at',
  ],
  [SheetTab.TeamRoles]: [
    'email',
    'name',
    'role',
    'department',
    'active',
    'updated_at',
  ],
};

export const ALL_REQUIRED_TABS: SheetTab[] = [
  SheetTab.Departments,
  SheetTab.Complaints,
  SheetTab.Systems,
  SheetTab.DailyTasks,
  SheetTab.NetworkHealth,
  SheetTab.TeamRoles,
];

export interface RolePermissions {
  canManageDepartments: boolean;
  canDeleteDepartments: boolean;
  canCreateComplaints: boolean;
  canEditComplaints: boolean;
  canDeleteComplaints: boolean;
  canManageSystems: boolean;
  canDeleteSystems: boolean;
  canManageTasks: boolean;
  canDeleteTasks: boolean;
  canManageNetwork: boolean;
  canDeleteNetwork: boolean;
  canManageRoles: boolean;
  canManageConnection: boolean;
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  [UserRole.Admin]: {
    canManageDepartments: true,
    canDeleteDepartments: true,
    canCreateComplaints: true,
    canEditComplaints: true,
    canDeleteComplaints: true,
    canManageSystems: true,
    canDeleteSystems: true,
    canManageTasks: true,
    canDeleteTasks: true,
    canManageNetwork: true,
    canDeleteNetwork: true,
    canManageRoles: true,
    canManageConnection: true,
  },
  [UserRole.ITLead]: {
    canManageDepartments: true,
    canDeleteDepartments: false,
    canCreateComplaints: true,
    canEditComplaints: true,
    canDeleteComplaints: true,
    canManageSystems: true,
    canDeleteSystems: true,
    canManageTasks: true,
    canDeleteTasks: true,
    canManageNetwork: true,
    canDeleteNetwork: true,
    canManageRoles: false,
    canManageConnection: true,
  },
  [UserRole.Technician]: {
    canManageDepartments: false,
    canDeleteDepartments: false,
    canCreateComplaints: true,
    canEditComplaints: true,
    canDeleteComplaints: false,
    canManageSystems: true,
    canDeleteSystems: false,
    canManageTasks: true,
    canDeleteTasks: false,
    canManageNetwork: true,
    canDeleteNetwork: false,
    canManageRoles: false,
    canManageConnection: false,
  },
  [UserRole.Viewer]: {
    canManageDepartments: false,
    canDeleteDepartments: false,
    canCreateComplaints: false,
    canEditComplaints: false,
    canDeleteComplaints: false,
    canManageSystems: false,
    canDeleteSystems: false,
    canManageTasks: false,
    canDeleteTasks: false,
    canManageNetwork: false,
    canDeleteNetwork: false,
    canManageRoles: false,
    canManageConnection: false,
  },
};

export interface ConfirmInputPrompt {
  label: string;
  placeholder?: string;
  initialValue?: string;
  presets?: string[];
  helperText?: string;
}

export interface ConfirmRequest {
  title: string;
  description: string;
  details?: string[];
  inputPrompt?: ConfirmInputPrompt;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: (inputValue?: string) => Promise<void> | void;
}
