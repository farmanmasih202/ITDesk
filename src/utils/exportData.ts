import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ITOpsDatabase } from '../types/itOps';

export interface ExportColumn<T> {
  header: string;
  accessor: (row: T) => string | number | boolean;
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function sanitizeFilename(base: string): string {
  const clean = base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const stamp = new Date().toISOString().slice(0, 10);
  return `${clean || 'griddesk-export'}-${stamp}`;
}

export function exportToCsv<T>(
  filenameBase: string,
  columns: ExportColumn<T>[],
  rows: T[]
): void {
  const headerLine = columns.map((c) => escapeCsvCell(c.header)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((col) => escapeCsvCell(col.accessor(row))).join(',')
  );
  const csvContent = [headerLine, ...dataLines].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${sanitizeFilename(filenameBase)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToExcel<T>(
  filenameBase: string,
  sheetName: string,
  columns: ExportColumn<T>[],
  rows: T[]
): void {
  const headers = columns.map((c) => c.header);
  const body = rows.map((row) => columns.map((col) => col.accessor(row)));
  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...body]);
  worksheet['!cols'] = headers.map((h, idx) => {
    const maxLen = body.reduce(
      (acc, r) => Math.max(acc, String(r[idx] ?? '').length),
      h.length
    );
    return { wch: Math.min(Math.max(maxLen + 3, 12), 42) };
  });
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${sanitizeFilename(filenameBase)}.xlsx`);
}

export function exportFullDatabaseExcel(
  spreadsheetTitle: string,
  db: ITOpsDatabase
): void {
  const workbook = XLSX.utils.book_new();

  const append = (name: string, headers: string[], data: (string | number | boolean)[][]) => {
    const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
    ws['!cols'] = headers.map((h, idx) => {
      const maxLen = data.reduce((acc, r) => Math.max(acc, String(r[idx] ?? '').length), h.length);
      return { wch: Math.min(Math.max(maxLen + 3, 12), 42) };
    });
    XLSX.utils.book_append_sheet(workbook, ws, name.slice(0, 31));
  };

  append(
    'Departments',
    ['ID', 'Name', 'Code', 'Manager', 'Assigned Systems', 'Target Systems', 'Network Zone', 'Status', 'Notes', 'Updated'],
    db.departments.map((d) => [
      d.id, d.name, d.code, d.manager, d.assigned_systems, d.target_systems, d.network_zone, d.status, d.notes, d.updated_at,
    ])
  );
  append(
    'Complaints',
    ['Ticket ID', 'Issue', 'Department', 'Category', 'Priority', 'Status', 'Reporter', 'Assigned To', 'Reported At', 'Updated', 'Resolution Notes', 'Resolution Time'],
    db.complaints.map((c) => [
      c.id, c.title, c.department, c.category, c.priority, c.status, c.reporter, c.assigned_to, c.reported_at, c.updated_at, c.resolution_notes, c.resolution_time,
    ])
  );
  append(
    'Systems',
    ['ID', 'Asset Tag', 'Department', 'Hostname', 'Model', 'Assigned To', 'Prep Status', 'IP Address', 'Notes', 'Updated'],
    db.systems.map((s) => [
      s.id, s.asset_tag, s.department, s.hostname, s.model, s.assigned_to, s.prep_status, s.ip_address, s.notes, s.updated_at,
    ])
  );
  append(
    'DailyTasks',
    ['ID', 'Task', 'Category', 'Priority', 'Status', 'Assigned To', 'Due Time', 'Notes', 'Updated', 'Posted At', 'Completed At'],
    db.dailyTasks.map((t) => [
      t.id, t.title, t.category, t.priority, t.status, t.assigned_to, t.due_time, t.notes, t.updated_at, t.posted_at, t.completed_at,
    ])
  );
  append(
    'NetworkHealth',
    ['ID', 'Zone', 'Department', 'Status', 'Uptime %', 'Latency (ms)', 'Bandwidth (Mbps)', 'Packet Loss %', 'Last Issue', 'Checked At'],
    db.networkNodes.map((n) => [
      n.id, n.zone, n.department, n.status, n.uptime_pct, n.latency_ms, n.bandwidth_mbps, n.packet_loss_pct, n.last_issue, n.checked_at,
    ])
  );
  append(
    'TeamRoles',
    ['Email', 'Name', 'Role', 'Department', 'Active', 'Updated'],
    db.teamRoles.map((r) => [
      r.email, r.name, r.role, r.department, r.active ? 'Active' : 'Inactive', r.updated_at,
    ])
  );

  XLSX.writeFile(workbook, `${sanitizeFilename(spreadsheetTitle || 'griddesk-it-ops')}.xlsx`);
}

export function exportToPdf<T>(
  filenameBase: string,
  reportTitle: string,
  subtitle: string,
  columns: ExportColumn<T>[],
  rows: T[]
): void {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const generatedAt = new Date().toLocaleString();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(reportTitle, 40, 44);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`${subtitle}  |  Generated ${generatedAt}  |  ${rows.length} record(s)`, 40, 62);

  autoTable(doc, {
    startY: 78,
    head: [columns.map((c) => c.header)],
    body: rows.map((row) => columns.map((col) => String(col.accessor(row) ?? ''))),
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.5,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 40, right: 40, bottom: 40 },
    didDrawPage: (data) => {
      const pageHeight = doc.internal.pageSize.getHeight();
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `GridDesk IT Operations Report  ·  Page ${data.pageNumber}`,
        40,
        pageHeight - 20
      );
    },
  });

  doc.save(`${sanitizeFilename(filenameBase)}.pdf`);
}
