import {
  ALL_REQUIRED_TABS,
  ComplaintCategory,
  ComplaintRecord,
  ComplaintStatus,
  DailyTaskRecord,
  DepartmentRecord,
  DepartmentStatus,
  DriveSpreadsheetFile,
  ITOpsDatabase,
  NetworkNodeRecord,
  NetworkStatus,
  PriorityLevel,
  SHEET_HEADERS,
  SheetTab,
  SpreadsheetInfo,
  SystemPrepStatus,
  SystemRecord,
  TaskCategory,
  TaskStatus,
  TeamRoleRecord,
  UserRole,
} from '../types/itOps';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_BASE = 'https://www.googleapis.com/drive/v3';

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

async function googleFetch<T>(
  url: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };

  const response = await fetch(url, { ...options, headers });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const payload = await response.json();
      if (payload?.error?.message) {
        message = payload.error.message;
      }
    } catch {
      // keep default message
    }
    throw new SheetsApiError(message, response.status);
  }

  return response.json() as Promise<T>;
}

function columnIndexToLetter(count: number): string {
  let result = '';
  let n = count;
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${stamp}${rand}`;
}

export function nowIsoShort(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(
    now.getHours()
  )}:${pad(now.getMinutes())}`;
}

export async function listAppSpreadsheets(
  token: string
): Promise<DriveSpreadsheetFile[]> {
  const q = encodeURIComponent(
    "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false"
  );
  const fields = encodeURIComponent('files(id,name,modifiedTime)');
  const data = await googleFetch<{ files?: DriveSpreadsheetFile[] }>(
    `${DRIVE_BASE}/files?q=${q}&fields=${fields}&orderBy=modifiedTime%20desc&pageSize=25`,
    token
  );
  return data.files ?? [];
}

interface RawSpreadsheetMetadata {
  spreadsheetId: string;
  spreadsheetUrl: string;
  properties: { title: string };
  sheets?: Array<{
    properties: { sheetId: number; title: string; index: number };
  }>;
}

export async function inspectSpreadsheet(
  token: string,
  spreadsheetId: string
): Promise<SpreadsheetInfo> {
  const meta = await googleFetch<RawSpreadsheetMetadata>(
    `${SHEETS_BASE}/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title,index)`,
    token
  );
  const existingTabs = (meta.sheets ?? []).map((s) => s.properties.title);
  const missingTabs = ALL_REQUIRED_TABS.filter(
    (tab) => !existingTabs.includes(tab)
  );
  return {
    id: meta.spreadsheetId,
    title: meta.properties.title,
    url: meta.spreadsheetUrl,
    existingTabs,
    missingTabs,
  };
}

export async function createITOperationsSpreadsheet(
  token: string,
  title: string,
  creatorEmail: string,
  creatorName: string
): Promise<SpreadsheetInfo> {
  const created = await googleFetch<RawSpreadsheetMetadata>(SHEETS_BASE, token, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: title.trim() || 'GridDesk IT Operations Database' },
      sheets: ALL_REQUIRED_TABS.map((tab, idx) => ({
        properties: {
          title: tab,
          index: idx,
          gridProperties: {
            frozenRowCount: 1,
            rowCount: 200,
            columnCount: Math.max(SHEET_HEADERS[tab].length, 8),
          },
        },
      })),
    }),
  });

  const sheetIdMap = new Map<string, number>();
  (created.sheets ?? []).forEach((s) => {
    sheetIdMap.set(s.properties.title, s.properties.sheetId);
  });

  // Write headers + creator Admin entry in TeamRoles (no fake operational data)
  const timestamp = nowIsoShort();
  const valueData = ALL_REQUIRED_TABS.map((tab) => {
    const headers = SHEET_HEADERS[tab];
    const lastCol = columnIndexToLetter(headers.length);
    const values: string[][] = [headers];
    if (tab === SheetTab.TeamRoles && creatorEmail) {
      values.push([
        creatorEmail.toLowerCase(),
        creatorName || creatorEmail.split('@')[0],
        UserRole.Admin,
        'IT Operations',
        'true',
        timestamp,
      ]);
    }
    return {
      range: `'${tab}'!A1:${lastCol}${values.length}`,
      values,
    };
  });

  await googleFetch(
    `${SHEETS_BASE}/${encodeURIComponent(created.spreadsheetId)}/values:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: valueData,
      }),
    }
  );

  // Format header rows with crisp slate styling
  const formatRequests = ALL_REQUIRED_TABS.map((tab) => {
    const numericId = sheetIdMap.get(tab);
    return {
      repeatCell: {
        range: {
          sheetId: numericId,
          startRowIndex: 0,
          endRowIndex: 1,
          startColumnIndex: 0,
          endColumnIndex: SHEET_HEADERS[tab].length,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.06, green: 0.09, blue: 0.16 },
            textFormat: {
              foregroundColor: { red: 1, green: 1, blue: 1 },
              bold: true,
              fontSize: 10,
            },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    };
  });

  await googleFetch(
    `${SHEETS_BASE}/${encodeURIComponent(created.spreadsheetId)}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ requests: formatRequests }),
    }
  );

  return {
    id: created.spreadsheetId,
    title: created.properties.title,
    url: created.spreadsheetUrl,
    existingTabs: [...ALL_REQUIRED_TABS],
    missingTabs: [],
  };
}

export async function initializeMissingTabs(
  token: string,
  spreadsheetId: string,
  missingTabs: SheetTab[],
  creatorEmail: string,
  creatorName: string
): Promise<void> {
  if (missingTabs.length === 0) return;

  const addSheetRequests = missingTabs.map((tab) => ({
    addSheet: {
      properties: {
        title: tab,
        gridProperties: {
          frozenRowCount: 1,
          rowCount: 200,
          columnCount: Math.max(SHEET_HEADERS[tab].length, 8),
        },
      },
    },
  }));

  await googleFetch(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ requests: addSheetRequests }),
    }
  );

  const timestamp = nowIsoShort();
  const valueData = missingTabs.map((tab) => {
    const headers = SHEET_HEADERS[tab];
    const lastCol = columnIndexToLetter(headers.length);
    const values: string[][] = [headers];
    if (tab === SheetTab.TeamRoles && creatorEmail) {
      values.push([
        creatorEmail.toLowerCase(),
        creatorName || creatorEmail.split('@')[0],
        UserRole.Admin,
        'IT Operations',
        'true',
        timestamp,
      ]);
    }
    return {
      range: `'${tab}'!A1:${lastCol}${values.length}`,
      values,
    };
  });

  await googleFetch(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: valueData,
      }),
    }
  );
}

function safeEnum<T extends string>(
  value: string | undefined,
  allowed: readonly T[],
  fallback: T
): T {
  const found = allowed.find(
    (item) => item.toLowerCase() === (value ?? '').trim().toLowerCase()
  );
  return found ?? fallback;
}

function safeNumber(value: string | undefined, fallback = 0): number {
  const cleaned = String(value ?? '').replace(/[,%]/g, '').trim();
  if (!cleaned) return fallback;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : fallback;
}

export async function fetchAllDatabaseData(
  token: string,
  spreadsheetId: string
): Promise<ITOpsDatabase> {
  const ranges = ALL_REQUIRED_TABS.map((tab) => {
    const lastCol = columnIndexToLetter(SHEET_HEADERS[tab].length);
    return `ranges=${encodeURIComponent(`'${tab}'!A1:${lastCol}2000`)}`;
  }).join('&');

  const response = await googleFetch<{
    valueRanges?: Array<{ range: string; values?: string[][] }>;
  }>(
    `${SHEETS_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values:batchGet?${ranges}&valueRenderOption=FORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`,
    token
  );

  const byIndex = response.valueRanges ?? [];

  const getDataRows = (tabIndex: number): Array<{ sheetRow: number; cells: string[] }> => {
    const rows = byIndex[tabIndex]?.values ?? [];
    // Skip row 0 (header row); sheetRow is 1-based row number in Sheets
    const out: Array<{ sheetRow: number; cells: string[] }> = [];
    for (let i = 1; i < rows.length; i += 1) {
      const raw = rows[i] ?? [];
      const hasAnyValue = raw.some((v) => String(v ?? '').trim() !== '');
      if (!hasAnyValue) continue;
      out.push({
        sheetRow: i + 1,
        cells: raw.map((v) => String(v ?? '').trim()),
      });
    }
    return out;
  };

  const departments: DepartmentRecord[] = getDataRows(0).map(({ sheetRow, cells }) => ({
    sheetRow,
    id: cells[0] || `DEPT-${sheetRow}`,
    name: cells[1] || 'Unnamed Department',
    code: cells[2] || '',
    manager: cells[3] || '',
    assigned_systems: safeNumber(cells[4], 0),
    target_systems: safeNumber(cells[5], 0),
    network_zone: cells[6] || '',
    status: safeEnum(
      cells[7],
      Object.values(DepartmentStatus),
      DepartmentStatus.Active
    ),
    notes: cells[8] || '',
    updated_at: cells[9] || '',
  }));

  const complaints: ComplaintRecord[] = getDataRows(1).map(({ sheetRow, cells }) => ({
    sheetRow,
    id: cells[0] || `TKT-${sheetRow}`,
    title: cells[1] || 'Untitled Issue',
    department: cells[2] || '',
    category: safeEnum(
      cells[3],
      Object.values(ComplaintCategory),
      ComplaintCategory.Other
    ),
    priority: safeEnum(
      cells[4],
      Object.values(PriorityLevel),
      PriorityLevel.Medium
    ),
    status: safeEnum(
      cells[5],
      Object.values(ComplaintStatus),
      ComplaintStatus.Open
    ),
    reporter: cells[6] || '',
    assigned_to: cells[7] || '',
    reported_at: cells[8] || '',
    updated_at: cells[9] || '',
    resolution_notes: cells[10] || '',
    resolution_time: cells[11] || '',
  }));

  const systems: SystemRecord[] = getDataRows(2).map(({ sheetRow, cells }) => ({
    sheetRow,
    id: cells[0] || `SYS-${sheetRow}`,
    asset_tag: cells[1] || '',
    department: cells[2] || '',
    hostname: cells[3] || '',
    model: cells[4] || '',
    assigned_to: cells[5] || '',
    prep_status: safeEnum(
      cells[6],
      Object.values(SystemPrepStatus),
      SystemPrepStatus.InQueue
    ),
    ip_address: cells[7] || '',
    notes: cells[8] || '',
    updated_at: cells[9] || '',
  }));

  const dailyTasks: DailyTaskRecord[] = getDataRows(3).map(({ sheetRow, cells }) => ({
    sheetRow,
    id: cells[0] || `TSK-${sheetRow}`,
    title: cells[1] || 'Untitled Task',
    category: safeEnum(
      cells[2],
      Object.values(TaskCategory),
      TaskCategory.Routine
    ),
    priority: safeEnum(
      cells[3],
      Object.values(PriorityLevel),
      PriorityLevel.Medium
    ),
    status: safeEnum(
      cells[4],
      Object.values(TaskStatus),
      TaskStatus.Todo
    ),
    assigned_to: cells[5] || '',
    due_time: cells[6] || '',
    notes: cells[7] || '',
    updated_at: cells[8] || '',
    posted_at: cells[9] || '',
    completed_at: cells[10] || '',
  }));

  const networkNodes: NetworkNodeRecord[] = getDataRows(4).map(
    ({ sheetRow, cells }) => ({
      sheetRow,
      id: cells[0] || `NET-${sheetRow}`,
      zone: cells[1] || '',
      department: cells[2] || '',
      status: safeEnum(
        cells[3],
        Object.values(NetworkStatus),
        NetworkStatus.Operational
      ),
      uptime_pct: safeNumber(cells[4], 100),
      latency_ms: safeNumber(cells[5], 0),
      bandwidth_mbps: safeNumber(cells[6], 0),
      packet_loss_pct: safeNumber(cells[7], 0),
      last_issue: cells[8] || '',
      checked_at: cells[9] || '',
    })
  );

  const teamRoles: TeamRoleRecord[] = getDataRows(5).map(({ sheetRow, cells }) => ({
    sheetRow,
    email: (cells[0] || '').toLowerCase(),
    name: cells[1] || '',
    role: safeEnum(cells[2], Object.values(UserRole), UserRole.Viewer),
    department: cells[3] || '',
    active: cells[4].toLowerCase() !== 'false',
    updated_at: cells[5] || '',
  }));

  return {
    departments,
    complaints,
    systems,
    dailyTasks,
    networkNodes,
    teamRoles,
  };
}

export async function appendSheetRow(
  token: string,
  spreadsheetId: string,
  tab: SheetTab,
  values: (string | number | boolean)[]
): Promise<void> {
  const lastCol = columnIndexToLetter(SHEET_HEADERS[tab].length);
  await googleFetch(
    `${SHEETS_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(`'${tab}'!A:${lastCol}`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ values: [values.map((v) => String(v))] }),
    }
  );
}

export async function updateSheetRow(
  token: string,
  spreadsheetId: string,
  tab: SheetTab,
  sheetRow: number,
  values: (string | number | boolean)[]
): Promise<void> {
  const lastCol = columnIndexToLetter(SHEET_HEADERS[tab].length);
  const range = `'${tab}'!A${sheetRow}:${lastCol}${sheetRow}`;
  await googleFetch(
    `${SHEETS_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values: [values.map((v) => String(v))] }),
    }
  );
}

export async function deleteSheetRow(
  token: string,
  spreadsheetId: string,
  tab: SheetTab,
  sheetRow: number
): Promise<void> {
  const meta = await googleFetch<RawSpreadsheetMetadata>(
    `${SHEETS_BASE}/${encodeURIComponent(
      spreadsheetId
    )}?fields=sheets.properties(sheetId,title)`,
    token
  );
  const targetSheet = meta.sheets?.find((s) => s.properties.title === tab);
  if (!targetSheet) {
    throw new SheetsApiError(`Worksheet tab "${tab}" not found.`, 404);
  }
  await googleFetch(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId: targetSheet.properties.sheetId,
                dimension: 'ROWS',
                startIndex: sheetRow - 1,
                endIndex: sheetRow,
              },
            },
          },
        ],
      }),
    }
  );
}

export function serializeDepartment(d: Omit<DepartmentRecord, 'sheetRow'>): string[] {
  return [
    d.id,
    d.name,
    d.code,
    d.manager,
    String(d.assigned_systems),
    String(d.target_systems),
    d.network_zone,
    d.status,
    d.notes,
    d.updated_at,
  ];
}

export function serializeComplaint(c: Omit<ComplaintRecord, 'sheetRow'>): string[] {
  return [
    c.id,
    c.title,
    c.department,
    c.category,
    c.priority,
    c.status,
    c.reporter,
    c.assigned_to,
    c.reported_at,
    c.updated_at,
    c.resolution_notes,
    c.resolution_time,
  ];
}

export function serializeSystem(s: Omit<SystemRecord, 'sheetRow'>): string[] {
  return [
    s.id,
    s.asset_tag,
    s.department,
    s.hostname,
    s.model,
    s.assigned_to,
    s.prep_status,
    s.ip_address,
    s.notes,
    s.updated_at,
  ];
}

export function serializeTask(t: Omit<DailyTaskRecord, 'sheetRow'>): string[] {
  return [
    t.id,
    t.title,
    t.category,
    t.priority,
    t.status,
    t.assigned_to,
    t.due_time,
    t.notes,
    t.updated_at,
    t.posted_at,
    t.completed_at,
  ];
}

export function serializeNetworkNode(n: Omit<NetworkNodeRecord, 'sheetRow'>): string[] {
  return [
    n.id,
    n.zone,
    n.department,
    n.status,
    String(n.uptime_pct),
    String(n.latency_ms),
    String(n.bandwidth_mbps),
    String(n.packet_loss_pct),
    n.last_issue,
    n.checked_at,
  ];
}

export function serializeTeamRole(r: Omit<TeamRoleRecord, 'sheetRow'>): string[] {
  return [
    r.email.toLowerCase(),
    r.name,
    r.role,
    r.department,
    r.active ? 'true' : 'false',
    r.updated_at,
  ];
}
