export function formatDateTimeDisplay(raw: string): string {
  const value = raw.trim();
  if (!value) return '—';

  // Fallback if Google Sheets ever returns a numeric serial date/time
  if (/^\d+(\.\d+)?$/.test(value)) {
    const serial = Number(value);
    if (serial > 20000) {
      const utcMs = Math.round((serial - 25569) * 86400 * 1000);
      const d = new Date(utcMs);
      if (!Number.isNaN(d.getTime())) {
        const datePart = d.toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });
        const timePart = d.toLocaleTimeString(undefined, {
          hour: '2-digit',
          minute: '2-digit',
        });
        return `${datePart} · ${timePart}`;
      }
    }
  }

  // Standard "YYYY-MM-DD HH:mm" or ISO string
  const normalized = value.includes('T') ? value : value.replace(' ', 'T');
  const parsed = new Date(normalized);
  if (!Number.isNaN(parsed.getTime())) {
    const datePart = parsed.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const hasTime = /\d{1,2}:\d{2}/.test(value);
    if (hasTime) {
      const timePart = parsed.toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
      });
      return `${datePart} · ${timePart}`;
    }
    return datePart;
  }

  return value;
}
