import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Building2,
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  RefreshCw,
  ShieldCheck,
  Ticket,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  ComplaintRecord,
  ComplaintStatus,
  ConfirmRequest,
  DailyTaskRecord,
  DepartmentRecord,
  ITOpsDatabase,
  NavSection,
  NetworkNodeRecord,
  ROLE_PERMISSIONS,
  SheetTab,
  SpreadsheetInfo,
  SystemPrepStatus,
  SystemRecord,
  TaskStatus,
  TeamRoleRecord,
  UserRole,
} from './types/itOps';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/auth';
import {
  appendSheetRow,
  createITOperationsSpreadsheet,
  deleteSheetRow,
  fetchAllDatabaseData,
  generateId,
  initializeMissingTabs,
  inspectSpreadsheet,
  nowIsoShort,
  serializeComplaint,
  serializeDepartment,
  serializeNetworkNode,
  serializeSystem,
  serializeTask,
  serializeTeamRole,
  SheetsApiError,
  updateSheetRow,
} from './services/sheetsApi';
import {
  exportFullDatabaseExcel,
  exportToCsv,
  exportToExcel,
  exportToPdf,
} from './utils/exportData';
import { SignedOutLanding } from './components/SignedOutLanding';
import { SpreadsheetConnectView } from './components/SpreadsheetConnectView';
import { ConfirmModal } from './components/ConfirmModal';
import { ExportMenu } from './components/ExportMenu';
import { OverviewView } from './components/views/OverviewView';
import { DepartmentsSystemsView } from './components/views/DepartmentsSystemsView';
import { ComplaintsView } from './components/views/ComplaintsView';
import { DailyTasksView } from './components/views/DailyTasksView';
import { NetworkHealthView } from './components/views/NetworkHealthView';
import { TeamRolesView } from './components/views/TeamRolesView';

const STORAGE_SHEET_KEY = 'griddesk_spreadsheet_id';
const EMPTY_DB: ITOpsDatabase = {
  departments: [],
  complaints: [],
  systems: [],
  dailyTasks: [],
  networkNodes: [],
  teamRoles: [],
};

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  title: string;
  subtitle: string;
  icon: typeof LayoutDashboard;
}> = [
  {
    id: 'overview',
    label: 'Overview',
    title: 'IT Operations Overview',
    subtitle: 'Daily workflow, assigned systems, open complaints, and network health',
    icon: LayoutDashboard,
  },
  {
    id: 'departments',
    label: 'Departments & Systems',
    title: 'Departments & Computer Systems',
    subtitle: 'Track assigned computer counts per department and workstation prep pipeline',
    icon: Building2,
  },
  {
    id: 'complaints',
    label: 'Complaints',
    title: 'Complaints & Tickets',
    subtitle: 'Log departmental complaints, filter priorities, and update ticket status live',
    icon: Ticket,
  },
  {
    id: 'tasks',
    label: 'Daily Tasks',
    title: 'Daily Routine Tasks',
    subtitle: 'Coordinate IT team daily shift workflow and maintenance priorities',
    icon: CheckSquare,
  },
  {
    id: 'network',
    label: 'Network Health',
    title: 'Network Health Monitor',
    subtitle: 'Track uptime, latency, bandwidth, and packet loss across departmental zones',
    icon: Network,
  },
  {
    id: 'team',
    label: 'Team & Roles',
    title: 'Team Access & Settings',
    subtitle: 'Manage role-based permissions and Google Worksheet connection',
    icon: ShieldCheck,
  },
];

export default function App() {
  // Auth state
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Connected Google Sheets state
  const [spreadsheet, setSpreadsheet] = useState<SpreadsheetInfo | null>(null);
  const [connectingSheet, setConnectingSheet] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [db, setDb] = useState<ITOpsDatabase>(EMPTY_DB);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [liveSyncEnabled, setLiveSyncEnabled] = useState(true);

  // Navigation & UI state
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Cross-view quick action triggers
  const [newComplaintSignal, setNewComplaintSignal] = useState(0);
  const [newDepartmentSignal, setNewDepartmentSignal] = useState(0);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  const handleUnauthorized = useCallback(() => {
    clearAccessToken();
    setToken(null);
    setNeedsAuth(true);
    setAuthNotice('Your Google session expired. Please sign in again to continue syncing.');
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const syncDatabase = useCallback(
    async (
      accessToken: string,
      sheetId: string,
      options: { initial?: boolean } = {}
    ) => {
      if (options.initial) setIsLoadingData(true);
      setIsSyncing(true);
      setSyncError(null);
      try {
        const info = await inspectSpreadsheet(accessToken, sheetId);
        setSpreadsheet(info);
        if (info.missingTabs.length === 0) {
          const snapshot = await fetchAllDatabaseData(accessToken, sheetId);
          setDb(snapshot);
        } else {
          // Still try reading whatever tabs exist via safe empty state until user initializes missing tabs
          setDb(EMPTY_DB);
        }
        setLastSyncedAt(new Date());
      } catch (err) {
        if (err instanceof SheetsApiError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        const message =
          err instanceof Error ? err.message : 'Unable to sync with Google Sheets.';
        setSyncError(message);
      } finally {
        setIsSyncing(false);
        if (options.initial) setIsLoadingData(false);
      }
    },
    [handleUnauthorized]
  );

  // Auto-reconnect saved spreadsheet ID after sign-in
  useEffect(() => {
    if (!token || needsAuth) return;
    const savedId = window.localStorage.getItem(STORAGE_SHEET_KEY);
    if (savedId && !spreadsheet) {
      void syncDatabase(token, savedId, { initial: true });
    }
  }, [token, needsAuth, spreadsheet, syncDatabase]);

  // Real-time auto-polling every 15s when live sync is enabled
  useEffect(() => {
    if (
      !token ||
      !spreadsheet ||
      spreadsheet.missingTabs.length > 0 ||
      !liveSyncEnabled ||
      needsAuth
    ) {
      return;
    }
    const interval = window.setInterval(() => {
      if (!document.hidden && !confirmBusy) {
        void syncDatabase(token, spreadsheet.id);
      }
    }, 15000);
    return () => window.clearInterval(interval);
  }, [token, spreadsheet, liveSyncEnabled, needsAuth, confirmBusy, syncDatabase]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
      }
    } catch (err) {
      console.error('Sign-in failed:', err);
      setAuthNotice(
        'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setSpreadsheet(null);
    setDb(EMPTY_DB);
    setLastSyncedAt(null);
    setNeedsAuth(true);
  };

  const handleCreateSpreadsheet = async (title: string) => {
    if (!token || !user) return;
    setConnectingSheet(true);
    setConnectError(null);
    try {
      const created = await createITOperationsSpreadsheet(
        token,
        title,
        user.email ?? '',
        user.displayName ?? ''
      );
      window.localStorage.setItem(STORAGE_SHEET_KEY, created.id);
      setSpreadsheet(created);
      await syncDatabase(token, created.id, { initial: true });
      showToast('success', `Created "${created.title}" on Google Sheets.`);
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setConnectError(
        err instanceof Error
          ? err.message
          : 'Failed to create Google Spreadsheet.'
      );
    } finally {
      setConnectingSheet(false);
    }
  };

  const handleConnectSpreadsheetId = async (spreadsheetId: string) => {
    if (!token) return;
    setConnectingSheet(true);
    setConnectError(null);
    try {
      const info = await inspectSpreadsheet(token, spreadsheetId);
      window.localStorage.setItem(STORAGE_SHEET_KEY, info.id);
      setSpreadsheet(info);
      if (info.missingTabs.length === 0) {
        const snapshot = await fetchAllDatabaseData(token, info.id);
        setDb(snapshot);
        setLastSyncedAt(new Date());
      } else {
        setDb(EMPTY_DB);
      }
      showToast('success', `Connected to "${info.title}".`);
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setConnectError(
        err instanceof Error
          ? err.message
          : 'Could not open that spreadsheet. Verify the ID and your access permissions.'
      );
    } finally {
      setConnectingSheet(false);
    }
  };

  const handleDisconnectSpreadsheet = () => {
    window.localStorage.removeItem(STORAGE_SHEET_KEY);
    setSpreadsheet(null);
    setDb(EMPTY_DB);
    setLastSyncedAt(null);
    setSyncError(null);
  };

  // Resolve current user role from TeamRoles tab
  const currentUserEmail = (user?.email ?? '').toLowerCase();
  const currentUserName =
    user?.displayName || (user?.email ? user.email.split('@')[0] : 'IT User');

  const currentUserRole: UserRole = useMemo(() => {
    if (db.teamRoles.length === 0) {
      return UserRole.Admin;
    }
    const match = db.teamRoles.find((r) => r.email === currentUserEmail);
    if (!match || !match.active) return UserRole.Viewer;
    return match.role;
  }, [db.teamRoles, currentUserEmail]);

  const permissions = ROLE_PERMISSIONS[currentUserRole];

  // Execute confirmed mutation
  const executeConfirmedAction = async (inputValue?: string) => {
    if (!confirmRequest) return;
    setConfirmBusy(true);
    try {
      await confirmRequest.onConfirm(inputValue);
      setConfirmRequest(null);
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        setConfirmRequest(null);
        handleUnauthorized();
        return;
      }
      showToast(
        'error',
        err instanceof Error ? err.message : 'Google Sheets update failed.'
      );
      setConfirmRequest(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleInitMissingTabs = () => {
    if (!token || !spreadsheet || spreadsheet.missingTabs.length === 0) return;
    setConfirmRequest({
      title: 'Initialize missing worksheet tabs?',
      description: `This will add the required IT operations tabs and header rows to "${spreadsheet.title}". Existing tabs will not be altered.`,
      details: spreadsheet.missingTabs.map((t) => `+ Add tab: ${t}`),
      confirmLabel: 'Initialize Tabs',
      onConfirm: async () => {
        await initializeMissingTabs(
          token,
          spreadsheet.id,
          spreadsheet.missingTabs,
          currentUserEmail,
          currentUserName
        );
        await syncDatabase(token, spreadsheet.id, { initial: true });
        showToast('success', 'Worksheet tabs initialized.');
      },
    });
  };

  // --- CRUD Mutation Handlers (All guarded by RBAC + ConfirmModal) ---

  const handleSaveDepartment = (
    data: Omit<DepartmentRecord, 'sheetRow' | 'updated_at'>,
    existingRow?: number
  ) => {
    if (!token || !spreadsheet || !permissions.canManageDepartments) return;
    const isEdit = Boolean(existingRow);
    const id = data.id || generateId('DEPT');
    const updated_at = nowIsoShort();
    const record = { ...data, id, updated_at };
    setConfirmRequest({
      title: isEdit ? `Update department "${data.name}"?` : `Add department "${data.name}"?`,
      description: isEdit
        ? 'This will overwrite the existing row in the Departments worksheet tab.'
        : 'This will append a new department row to the Departments worksheet tab.',
      details: [
        `Department: ${record.name}${record.code ? ` (${record.code})` : ''}`,
        `Assigned systems: ${record.assigned_systems} · Target: ${record.target_systems}`,
        `Status: ${record.status}`,
      ],
      confirmLabel: isEdit ? 'Save Changes' : 'Add Department',
      onConfirm: async () => {
        if (existingRow) {
          await updateSheetRow(
            token,
            spreadsheet.id,
            SheetTab.Departments,
            existingRow,
            serializeDepartment(record)
          );
        } else {
          await appendSheetRow(
            token,
            spreadsheet.id,
            SheetTab.Departments,
            serializeDepartment(record)
          );
        }
        await syncDatabase(token, spreadsheet.id);
        showToast('success', isEdit ? 'Department updated.' : 'Department added.');
      },
    });
  };

  const handleDeleteDepartment = (dept: DepartmentRecord) => {
    if (!token || !spreadsheet || !permissions.canDeleteDepartments) return;
    setConfirmRequest({
      title: `Delete department "${dept.name}"?`,
      description:
        'This permanently removes the row from the Departments worksheet tab. This cannot be undone.',
      details: [`Row ${dept.sheetRow} · ${dept.id} · ${dept.name}`],
      confirmLabel: 'Delete Row',
      destructive: true,
      onConfirm: async () => {
        await deleteSheetRow(token, spreadsheet.id, SheetTab.Departments, dept.sheetRow);
        await syncDatabase(token, spreadsheet.id);
        showToast('success', `Deleted department "${dept.name}".`);
      },
    });
  };

  const findDepartmentByName = (name: string): DepartmentRecord | undefined => {
    const key = name.trim().toLowerCase();
    if (!key) return undefined;
    return db.departments.find((d) => d.name.trim().toLowerCase() === key);
  };

  const handleSaveSystem = (
    data: Omit<SystemRecord, 'sheetRow' | 'updated_at'>,
    existingRow?: number
  ) => {
    if (!token || !spreadsheet || !permissions.canManageSystems) return;
    const isEdit = Boolean(existingRow);
    const id = data.id || generateId('SYS');
    const updated_at = nowIsoShort();
    const record = { ...data, id, updated_at };
    const existingSystem = existingRow
      ? db.systems.find((s) => s.sheetRow === existingRow)
      : undefined;

    const oldDept = existingSystem
      ? findDepartmentByName(existingSystem.department)
      : undefined;
    const newDept = findDepartmentByName(record.department);
    const deptChanged =
      isEdit &&
      (existingSystem?.department ?? '').trim().toLowerCase() !==
        record.department.trim().toLowerCase();

    const details = [
      `Asset: ${record.asset_tag} · Host: ${record.hostname || '—'}`,
      `Department: ${record.department || '—'} · Prep status: ${record.prep_status}`,
    ];
    if (!isEdit && newDept) {
      details.push(
        `Assigned systems in ${newDept.name}: ${newDept.assigned_systems} → ${newDept.assigned_systems + 1}`
      );
    } else if (deptChanged) {
      if (oldDept) {
        details.push(
          `Assigned systems in ${oldDept.name}: ${oldDept.assigned_systems} → ${Math.max(0, oldDept.assigned_systems - 1)}`
        );
      }
      if (newDept) {
        details.push(
          `Assigned systems in ${newDept.name}: ${newDept.assigned_systems} → ${newDept.assigned_systems + 1}`
        );
      }
    }

    setConfirmRequest({
      title: isEdit ? `Update system "${data.asset_tag}"?` : `Add computer system "${data.asset_tag}"?`,
      description: isEdit
        ? 'This updates the system record in Google Sheets and adjusts departmental Assigned Computer Systems counts if reassigned.'
        : 'This assigns a new computer system and updates the matching department Assigned Computer Systems count.',
      details,
      confirmLabel: isEdit ? 'Save Changes' : 'Add System',
      onConfirm: async () => {
        if (existingRow) {
          await updateSheetRow(
            token,
            spreadsheet.id,
            SheetTab.Systems,
            existingRow,
            serializeSystem(record)
          );
          if (deptChanged) {
            if (oldDept) {
              await updateSheetRow(
                token,
                spreadsheet.id,
                SheetTab.Departments,
                oldDept.sheetRow,
                serializeDepartment({
                  ...oldDept,
                  assigned_systems: Math.max(0, oldDept.assigned_systems - 1),
                  updated_at,
                })
              );
            }
            if (newDept) {
              await updateSheetRow(
                token,
                spreadsheet.id,
                SheetTab.Departments,
                newDept.sheetRow,
                serializeDepartment({
                  ...newDept,
                  assigned_systems: newDept.assigned_systems + 1,
                  updated_at,
                })
              );
            }
          }
        } else {
          await appendSheetRow(
            token,
            spreadsheet.id,
            SheetTab.Systems,
            serializeSystem(record)
          );
          if (newDept) {
            await updateSheetRow(
              token,
              spreadsheet.id,
              SheetTab.Departments,
              newDept.sheetRow,
              serializeDepartment({
                ...newDept,
                assigned_systems: newDept.assigned_systems + 1,
                updated_at,
              })
            );
          }
        }
        await syncDatabase(token, spreadsheet.id);
        showToast('success', isEdit ? 'System updated.' : 'System added.');
      },
    });
  };

  const handleQuickSystemStatus = (sys: SystemRecord, next: SystemPrepStatus) => {
    if (!token || !spreadsheet || !permissions.canManageSystems) return;
    if (sys.prep_status === next) return;
    const updated = { ...sys, prep_status: next, updated_at: nowIsoShort() };
    setConfirmRequest({
      title: `Change prep status for ${sys.asset_tag || sys.hostname}?`,
      description: 'This updates the system record directly in the Systems worksheet tab.',
      details: [`${sys.prep_status}  →  ${next}`],
      confirmLabel: 'Update Status',
      onConfirm: async () => {
        await updateSheetRow(
          token,
          spreadsheet.id,
          SheetTab.Systems,
          sys.sheetRow,
          serializeSystem(updated)
        );
        await syncDatabase(token, spreadsheet.id);
        showToast('success', `Updated ${sys.asset_tag || sys.hostname} to ${next}.`);
      },
    });
  };

  const handleDeleteSystem = (sys: SystemRecord) => {
    if (!token || !spreadsheet || !permissions.canDeleteSystems) return;
    const matchedDept = findDepartmentByName(sys.department);
    const details = [`Row ${sys.sheetRow} · ${sys.asset_tag} · ${sys.department}`];
    if (matchedDept) {
      details.push(
        `Assigned systems in ${matchedDept.name}: ${matchedDept.assigned_systems} → ${Math.max(0, matchedDept.assigned_systems - 1)}`
      );
    }
    setConfirmRequest({
      title: `Delete computer system "${sys.asset_tag || sys.id}"?`,
      description:
        'This permanently deletes the row from the Systems worksheet tab and decrements the department Assigned Computer Systems count.',
      details,
      confirmLabel: 'Delete Row',
      destructive: true,
      onConfirm: async () => {
        await deleteSheetRow(token, spreadsheet.id, SheetTab.Systems, sys.sheetRow);
        if (matchedDept) {
          await updateSheetRow(
            token,
            spreadsheet.id,
            SheetTab.Departments,
            matchedDept.sheetRow,
            serializeDepartment({
              ...matchedDept,
              assigned_systems: Math.max(0, matchedDept.assigned_systems - 1),
              updated_at: nowIsoShort(),
            })
          );
        }
        await syncDatabase(token, spreadsheet.id);
        showToast('success', 'Computer system deleted.');
      },
    });
  };

  const handleSaveComplaint = (
    data: Omit<ComplaintRecord, 'sheetRow' | 'updated_at'>,
    existingRow?: number
  ) => {
    if (!token || !spreadsheet) return;
    const isEdit = Boolean(existingRow);
    if (isEdit && !permissions.canEditComplaints) return;
    if (!isEdit && !permissions.canCreateComplaints) return;

    const now = nowIsoShort();
    const record = {
      ...data,
      id: data.id || generateId('TKT'),
      reported_at: data.reported_at || now,
      updated_at: now,
    };

    setConfirmRequest({
      title: isEdit ? `Update ticket ${record.id}?` : 'Log new complaint?',
      description: isEdit
        ? 'This updates the complaint record in the Complaints worksheet tab.'
        : 'This appends a new ticket row to the Complaints worksheet tab.',
      details: [
        `Issue: ${record.title}`,
        `Department: ${record.department || '—'} · Priority: ${record.priority} · Status: ${record.status}`,
        ...(record.resolution_time
          ? [`Resolution time: ${record.resolution_time}`]
          : []),
      ],
      confirmLabel: isEdit ? 'Save Changes' : 'Create Complaint',
      onConfirm: async () => {
        if (existingRow) {
          await updateSheetRow(
            token,
            spreadsheet.id,
            SheetTab.Complaints,
            existingRow,
            serializeComplaint(record)
          );
        } else {
          await appendSheetRow(
            token,
            spreadsheet.id,
            SheetTab.Complaints,
            serializeComplaint(record)
          );
        }
        await syncDatabase(token, spreadsheet.id);
        showToast('success', isEdit ? 'Complaint updated.' : 'Complaint logged.');
      },
    });
  };

  const handleQuickComplaintStatus = (
    complaint: ComplaintRecord,
    next: ComplaintStatus
  ) => {
    if (!token || !spreadsheet || !permissions.canEditComplaints) return;
    if (complaint.status === next) return;
    const isResolving = next === ComplaintStatus.Resolved;
    setConfirmRequest({
      title: isResolving
        ? `Resolve complaint ${complaint.id}?`
        : `Update status for ${complaint.id}?`,
      description: isResolving
        ? `Enter how much time was spent resolving "${complaint.title}" before saving to Google Sheets.`
        : `Change status for "${complaint.title}" in the Complaints worksheet tab.`,
      details: [`${complaint.status}  →  ${next}`],
      ...(isResolving
        ? {
            inputPrompt: {
              label: 'Time spent to resolve',
              placeholder: 'e.g., 30 min, 1 hour, 1.5 hours',
              initialValue: complaint.resolution_time || '',
              presets: ['30 min', '1 hour', '1.5 hours', '2 hours'],
              helperText:
                'Pick a quick duration or type any custom time (for example: 45 min or 3 hours).',
            },
          }
        : {}),
      confirmLabel: isResolving ? 'Resolve & Save' : 'Update Status',
      onConfirm: async (enteredTime?: string) => {
        const resolutionTime = isResolving
          ? (enteredTime ?? complaint.resolution_time).trim()
          : complaint.resolution_time;
        const updated = {
          ...complaint,
          status: next,
          resolution_time: resolutionTime,
          updated_at: nowIsoShort(),
        };
        await updateSheetRow(
          token,
          spreadsheet.id,
          SheetTab.Complaints,
          complaint.sheetRow,
          serializeComplaint(updated)
        );
        await syncDatabase(token, spreadsheet.id);
        showToast(
          'success',
          isResolving && resolutionTime
            ? `Ticket ${complaint.id} resolved (${resolutionTime}).`
            : `Ticket ${complaint.id} marked ${next}.`
        );
      },
    });
  };

  const handleDeleteComplaint = (complaint: ComplaintRecord) => {
    if (!token || !spreadsheet || !permissions.canDeleteComplaints) return;
    setConfirmRequest({
      title: `Delete complaint ${complaint.id}?`,
      description: 'This permanently removes the ticket row from Google Sheets.',
      details: [`Row ${complaint.sheetRow} · ${complaint.title}`],
      confirmLabel: 'Delete Ticket',
      destructive: true,
      onConfirm: async () => {
        await deleteSheetRow(
          token,
          spreadsheet.id,
          SheetTab.Complaints,
          complaint.sheetRow
        );
        await syncDatabase(token, spreadsheet.id);
        showToast('success', `Deleted ticket ${complaint.id}.`);
      },
    });
  };

  const handleSaveTask = (
    data: Omit<DailyTaskRecord, 'sheetRow' | 'updated_at'>,
    existingRow?: number
  ) => {
    if (!token || !spreadsheet || !permissions.canManageTasks) return;
    const isEdit = Boolean(existingRow);
    const now = nowIsoShort();
    const record = {
      ...data,
      id: data.id || generateId('TSK'),
      posted_at: data.posted_at || now,
      completed_at:
        data.status === TaskStatus.Completed
          ? data.completed_at || now
          : '',
      updated_at: now,
    };
    setConfirmRequest({
      title: isEdit ? 'Update daily task?' : 'Add daily routine task?',
      description: isEdit
        ? 'Updates this task row in the DailyTasks worksheet tab.'
        : 'Appends a new task row to the DailyTasks worksheet tab.',
      details: [
        `Task: ${record.title}`,
        `${record.category} · Priority: ${record.priority} · Status: ${record.status}`,
      ],
      confirmLabel: isEdit ? 'Save Changes' : 'Add Task',
      onConfirm: async () => {
        if (existingRow) {
          await updateSheetRow(
            token,
            spreadsheet.id,
            SheetTab.DailyTasks,
            existingRow,
            serializeTask(record)
          );
        } else {
          await appendSheetRow(
            token,
            spreadsheet.id,
            SheetTab.DailyTasks,
            serializeTask(record)
          );
        }
        await syncDatabase(token, spreadsheet.id);
        showToast('success', isEdit ? 'Task updated.' : 'Task added.');
      },
    });
  };

  const handleQuickTaskStatus = (task: DailyTaskRecord, next: TaskStatus) => {
    if (!token || !spreadsheet || !permissions.canManageTasks) return;
    if (task.status === next) return;
    const now = nowIsoShort();
    const updated = {
      ...task,
      status: next,
      posted_at: task.posted_at || task.updated_at || now,
      completed_at: next === TaskStatus.Completed ? now : '',
      updated_at: now,
    };
    setConfirmRequest({
      title: `Change status for "${task.title}"?`,
      description: 'Writes the updated task status to the DailyTasks worksheet tab.',
      details: [`${task.status}  →  ${next}`],
      confirmLabel: 'Update Task',
      onConfirm: async () => {
        await updateSheetRow(
          token,
          spreadsheet.id,
          SheetTab.DailyTasks,
          task.sheetRow,
          serializeTask(updated)
        );
        await syncDatabase(token, spreadsheet.id);
        showToast('success', `Task marked ${next}.`);
      },
    });
  };

  const handleDeleteTask = (task: DailyTaskRecord) => {
    if (!token || !spreadsheet || !permissions.canDeleteTasks) return;
    setConfirmRequest({
      title: `Delete task "${task.title}"?`,
      description: 'This permanently deletes the task row from Google Sheets.',
      details: [`Row ${task.sheetRow} · ${task.id}`],
      confirmLabel: 'Delete Task',
      destructive: true,
      onConfirm: async () => {
        await deleteSheetRow(token, spreadsheet.id, SheetTab.DailyTasks, task.sheetRow);
        await syncDatabase(token, spreadsheet.id);
        showToast('success', 'Task deleted.');
      },
    });
  };

  const handleSaveNetworkNode = (
    data: Omit<NetworkNodeRecord, 'sheetRow' | 'checked_at'>,
    existingRow?: number
  ) => {
    if (!token || !spreadsheet || !permissions.canManageNetwork) return;
    const isEdit = Boolean(existingRow);
    const record = {
      ...data,
      id: data.id || generateId('NET'),
      checked_at: nowIsoShort(),
    };
    setConfirmRequest({
      title: isEdit ? `Log health check for "${record.zone}"?` : `Add network zone "${record.zone}"?`,
      description: 'Updates the NetworkHealth worksheet tab with the latest reading.',
      details: [
        `Zone: ${record.zone} · Status: ${record.status}`,
        `Uptime: ${record.uptime_pct}% · Latency: ${record.latency_ms} ms · Loss: ${record.packet_loss_pct}%`,
      ],
      confirmLabel: isEdit ? 'Save Check' : 'Add Zone',
      onConfirm: async () => {
        if (existingRow) {
          await updateSheetRow(
            token,
            spreadsheet.id,
            SheetTab.NetworkHealth,
            existingRow,
            serializeNetworkNode(record)
          );
        } else {
          await appendSheetRow(
            token,
            spreadsheet.id,
            SheetTab.NetworkHealth,
            serializeNetworkNode(record)
          );
        }
        await syncDatabase(token, spreadsheet.id);
        showToast('success', isEdit ? 'Network check saved.' : 'Network zone added.');
      },
    });
  };

  const handleDeleteNetworkNode = (node: NetworkNodeRecord) => {
    if (!token || !spreadsheet || !permissions.canDeleteNetwork) return;
    setConfirmRequest({
      title: `Delete network zone "${node.zone}"?`,
      description: 'This permanently removes the zone from the NetworkHealth tab.',
      details: [`Row ${node.sheetRow} · ${node.id}`],
      confirmLabel: 'Delete Zone',
      destructive: true,
      onConfirm: async () => {
        await deleteSheetRow(
          token,
          spreadsheet.id,
          SheetTab.NetworkHealth,
          node.sheetRow
        );
        await syncDatabase(token, spreadsheet.id);
        showToast('success', `Deleted network zone "${node.zone}".`);
      },
    });
  };

  const handleSaveRole = (
    data: Omit<TeamRoleRecord, 'sheetRow' | 'updated_at'>,
    existingRow?: number
  ) => {
    if (!token || !spreadsheet || !permissions.canManageRoles) return;
    const isEdit = Boolean(existingRow);
    const record = { ...data, updated_at: nowIsoShort() };
    setConfirmRequest({
      title: isEdit ? `Update role for ${record.email}?` : `Add ${record.email} to TeamRoles?`,
      description:
        'Access permissions take effect immediately based on the TeamRoles worksheet tab.',
      details: [
        `Email: ${record.email}`,
        `Role: ${record.role} · Active: ${record.active ? 'Yes' : 'No'}`,
      ],
      confirmLabel: isEdit ? 'Save Role' : 'Add Member',
      onConfirm: async () => {
        if (existingRow) {
          await updateSheetRow(
            token,
            spreadsheet.id,
            SheetTab.TeamRoles,
            existingRow,
            serializeTeamRole(record)
          );
        } else {
          await appendSheetRow(
            token,
            spreadsheet.id,
            SheetTab.TeamRoles,
            serializeTeamRole(record)
          );
        }
        await syncDatabase(token, spreadsheet.id);
        showToast('success', isEdit ? 'Role updated.' : 'Team member added.');
      },
    });
  };

  const handleDeleteRole = (record: TeamRoleRecord) => {
    if (!token || !spreadsheet || !permissions.canManageRoles) return;
    setConfirmRequest({
      title: `Remove ${record.email}?`,
      description:
        'Removes this user from the TeamRoles tab. If they sign in again, they will default to Viewer (read-only).',
      details: [`Row ${record.sheetRow} · ${record.role}`],
      confirmLabel: 'Remove Member',
      destructive: true,
      onConfirm: async () => {
        await deleteSheetRow(
          token,
          spreadsheet.id,
          SheetTab.TeamRoles,
          record.sheetRow
        );
        await syncDatabase(token, spreadsheet.id);
        showToast('success', `Removed ${record.email}.`);
      },
    });
  };

  // --- Gate 1: Auth checking spinner ---
  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8FA]">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <RefreshCw className="h-4 w-4 animate-spin text-blue-700" />
          <span>Checking Google session...</span>
        </div>
      </div>
    );
  }

  // --- Gate 2: Signed-out landing ---
  if (needsAuth || !token || !user) {
    return (
      <SignedOutLanding
        onSignIn={handleLogin}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  // --- Gate 3: No Google Spreadsheet connected yet ---
  if (!spreadsheet) {
    return (
      <SpreadsheetConnectView
        userEmail={currentUserEmail}
        userName={currentUserName}
        token={token}
        busy={connectingSheet || isLoadingData}
        error={connectError}
        onCreateSpreadsheet={handleCreateSpreadsheet}
        onConnectSpreadsheetId={handleConnectSpreadsheetId}
        onSignOut={handleSignOut}
        onUnauthorized={handleUnauthorized}
      />
    );
  }

  const currentNav =
    NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0];

  const handleOverviewExportSummary = (kind: 'csv' | 'excel' | 'pdf') => {
    const cols = [
      { header: 'Ticket ID', accessor: (c: ComplaintRecord) => c.id },
      { header: 'Issue', accessor: (c: ComplaintRecord) => c.title },
      { header: 'Department', accessor: (c: ComplaintRecord) => c.department },
      { header: 'Priority', accessor: (c: ComplaintRecord) => c.priority },
      { header: 'Status', accessor: (c: ComplaintRecord) => c.status },
      { header: 'Assigned To', accessor: (c: ComplaintRecord) => c.assigned_to },
      { header: 'Resolution Time', accessor: (c: ComplaintRecord) => c.resolution_time },
      { header: 'Updated', accessor: (c: ComplaintRecord) => c.updated_at },
    ];
    if (kind === 'csv') exportToCsv('it-complaints-summary', cols, db.complaints);
    if (kind === 'excel')
      exportToExcel('it-complaints-summary', 'Complaints', cols, db.complaints);
    if (kind === 'pdf')
      exportToPdf(
        'it-ops-summary',
        `${spreadsheet.title} — Executive Summary`,
        `Complaints snapshot · ${db.departments.length} departments · ${db.departments.reduce((sum, d) => sum + d.assigned_systems, 0)} assigned systems`,
        cols,
        db.complaints
      );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-2.5 whitespace-nowrap">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-xs font-bold text-white">
            GD
          </span>
          <span className="font-display text-base font-bold tracking-tight text-slate-900">
            GridDesk
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveSection(item.id);
                setMobileMenuOpen(false);
              }}
              className={`flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Spreadsheet quick link & signed-in profile */}
      <div className="border-t border-slate-200 p-4 space-y-3">
        <a
          href={spreadsheet.url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100"
        >
          <span className="truncate font-medium">{spreadsheet.title}</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        </a>

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-slate-900">
              {currentUserName}
            </div>
            <div className="truncate text-xs text-slate-500">
              {currentUserRole}
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            className="rounded-md p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F8FA] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 lg:fixed lg:inset-y-0 lg:left-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 h-full w-64 border-r border-slate-200 bg-white">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
                {currentNav.title}
              </h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block">
                {currentNav.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {lastSyncedAt && (
              <span className="hidden font-mono text-xs text-slate-500 xl:inline tabular-nums">
                Synced {lastSyncedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            )}
            <button
              type="button"
              onClick={() => void syncDatabase(token, spreadsheet.id)}
              disabled={isSyncing}
              className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 text-slate-500 ${isSyncing ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Sync</span>
            </button>
            {activeSection === 'overview' && (
              <ExportMenu
                label="Export"
                onExportCsv={() => handleOverviewExportSummary('csv')}
                onExportExcel={() => handleOverviewExportSummary('excel')}
                onExportPdf={() => handleOverviewExportSummary('pdf')}
                onExportFullWorkbook={() =>
                  exportFullDatabaseExcel(spreadsheet.title, db)
                }
              />
            )}
          </div>
        </header>

        {/* Main Scroll Area */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {/* Missing tabs alert */}
          {spreadsheet.missingTabs.length > 0 && (
            <div className="mb-6 flex flex-col gap-4 rounded-lg border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-amber-900">
                  Spreadsheet needs setup tabs
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-amber-800">
                  Missing worksheet tab(s):{' '}
                  <span className="font-mono font-medium">
                    {spreadsheet.missingTabs.join(', ')}
                  </span>
                  . Initialize them to enable live syncing for all views.
                </p>
              </div>
              <button
                type="button"
                onClick={handleInitMissingTabs}
                className="h-10 whitespace-nowrap shrink-0 rounded-md bg-amber-700 px-4 text-sm font-medium text-white hover:bg-amber-800"
              >
                Initialize Missing Tabs
              </button>
            </div>
          )}

          {/* Sync error inline banner */}
          {syncError && (
            <div
              role="alert"
              className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{syncError}</span>
              </div>
              <button
                type="button"
                onClick={() => void syncDatabase(token, spreadsheet.id)}
                className="text-xs font-semibold underline hover:text-red-900"
              >
                Retry sync
              </button>
            </div>
          )}

          {/* Loading skeleton on initial fetch */}
          {isLoadingData ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-28 animate-pulse rounded-lg border border-slate-200 bg-white"
                  />
                ))}
              </div>
              <div className="h-72 animate-pulse rounded-lg border border-slate-200 bg-white" />
            </div>
          ) : (
            <>
              {activeSection === 'overview' && (
                <OverviewView
                  db={db}
                  permissions={permissions}
                  onNavigate={setActiveSection}
                  onQuickAddDepartment={() => {
                    setActiveSection('departments');
                    setNewDepartmentSignal((n) => n + 1);
                  }}
                  onQuickAddComplaint={() => {
                    setActiveSection('complaints');
                    setNewComplaintSignal((n) => n + 1);
                  }}
                  onQuickTaskStatusChange={handleQuickTaskStatus}
                  onQuickComplaintStatusChange={handleQuickComplaintStatus}
                />
              )}

              {activeSection === 'departments' && (
                <DepartmentsSystemsView
                  departments={db.departments}
                  systems={db.systems}
                  permissions={permissions}
                  openNewDepartmentSignal={newDepartmentSignal}
                  onSaveDepartment={handleSaveDepartment}
                  onDeleteDepartment={handleDeleteDepartment}
                  onSaveSystem={handleSaveSystem}
                  onQuickSystemStatus={handleQuickSystemStatus}
                  onDeleteSystem={handleDeleteSystem}
                />
              )}

              {activeSection === 'complaints' && (
                <ComplaintsView
                  complaints={db.complaints}
                  departments={db.departments}
                  permissions={permissions}
                  currentUserName={currentUserName}
                  openNewComplaintSignal={newComplaintSignal}
                  onSaveComplaint={handleSaveComplaint}
                  onQuickStatusChange={handleQuickComplaintStatus}
                  onDeleteComplaint={handleDeleteComplaint}
                />
              )}

              {activeSection === 'tasks' && (
                <DailyTasksView
                  tasks={db.dailyTasks}
                  permissions={permissions}
                  currentUserName={currentUserName}
                  onSaveTask={handleSaveTask}
                  onQuickTaskStatus={handleQuickTaskStatus}
                  onDeleteTask={handleDeleteTask}
                />
              )}

              {activeSection === 'network' && (
                <NetworkHealthView
                  nodes={db.networkNodes}
                  departments={db.departments}
                  permissions={permissions}
                  onSaveNode={handleSaveNetworkNode}
                  onDeleteNode={handleDeleteNetworkNode}
                />
              )}

              {activeSection === 'team' && (
                <TeamRolesView
                  roles={db.teamRoles}
                  departments={db.departments}
                  currentUserEmail={currentUserEmail}
                  currentUserRole={currentUserRole}
                  permissions={permissions}
                  spreadsheet={spreadsheet}
                  liveSyncEnabled={liveSyncEnabled}
                  onToggleLiveSync={setLiveSyncEnabled}
                  onSaveRole={handleSaveRole}
                  onDeleteRole={handleDeleteRole}
                  onDisconnectSpreadsheet={handleDisconnectSpreadsheet}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Confirmation Modal */}
      <ConfirmModal
        request={confirmRequest}
        busy={confirmBusy}
        onCancel={() => {
          if (!confirmBusy) setConfirmRequest(null);
        }}
        onConfirm={(inputValue) => void executeConfirmedAction(inputValue)}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-md border px-4 py-3 text-sm font-medium shadow-lg ${
            toast.type === 'success'
              ? 'border-emerald-200 bg-white text-emerald-800'
              : 'border-red-200 bg-white text-red-800'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-2 text-slate-400 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
