import { DEFAULT_CURRENCY, DATE_LOCALE } from '@/lib/pos/constants';

const CURRENCY_SUFFIX: Record<string, string> = {
  USD: '$US',
  CDF: 'FC',
};

function isValidAmount(value: string | number | null | undefined): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'number') return Number.isFinite(value);
  const normalized = value.trim().replace(/\s/g, '').replace(',', '.');
  return normalized.length > 0 && Number.isFinite(Number(normalized));
}

export function formatNumber(value: number, decimals = 2): string {
  const fixed = Math.abs(value).toFixed(decimals);
  const [whole, frac] = fixed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const sign = value < 0 ? '-' : '';
  return decimals > 0 ? `${sign}${grouped},${frac}` : `${sign}${grouped}`;
}

export function formatMoney(
  value: string | number | null | undefined,
  currency = DEFAULT_CURRENCY,
): string {
  if (!isValidAmount(value)) return '—';
  const numeric = typeof value === 'number' ? value : Number(String(value).replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(numeric)) return '—';
  const suffix = CURRENCY_SUFFIX[currency] ?? currency;
  const sign = numeric < 0 ? '-' : '';
  return `${sign}${formatNumber(Math.abs(numeric), 2)} ${suffix}`;
}

export function formatQty(value: string | number | null | undefined): string {
  if (!isValidAmount(value)) return '—';
  const numeric = typeof value === 'number' ? value : Number(String(value).replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(numeric)) return '—';
  if (Number.isInteger(numeric)) return formatNumber(numeric, 0);
  const rounded = Math.round(numeric * 100) / 100;
  return formatNumber(rounded, Number.isInteger(rounded * 10) ? 1 : 2);
}

export function parseIsoDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatTime(value: string | null | undefined): string {
  const date = parseIsoDate(value);
  if (!date) return '—';
  return date.toLocaleTimeString(DATE_LOCALE, { hour: '2-digit', minute: '2-digit' });
}

export function formatDateShort(value: string | null | undefined): string {
  const date = parseIsoDate(value);
  if (!date) return '—';
  return date.toLocaleDateString(DATE_LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateLong(value: string | null | undefined): string {
  const date = parseIsoDate(value);
  if (!date) return '—';
  return date.toLocaleDateString(DATE_LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function formatDateTime(value: string | null | undefined): string {
  const date = parseIsoDate(value);
  if (!date) return '—';
  return `${date.toLocaleDateString(DATE_LOCALE, { day: 'numeric', month: 'short', year: 'numeric' })}, ${formatTime(value)}`;
}

/** Label for list grouping: "Aujourd'hui", "Hier" or a short date. */
export function formatRelativeDay(value: string | null | undefined): string {
  const date = parseIsoDate(value);
  if (!date) return '—';
  const today = new Date();
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dayDiff = Math.round((startOf(today) - startOf(date)) / 86_400_000);
  if (dayDiff === 0) return "Aujourd'hui";
  if (dayDiff === 1) return 'Hier';
  return formatDateShort(value);
}

/** YYYY-MM-DD in local time. */
export function toBusinessDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatBusinessDate(value: string | null | undefined): string {
  if (!value) return '—';
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return value;
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString(DATE_LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** Short uppercase reference for display, e.g. "req_a1b2c3" -> "A1B2C3". */
export function shortRef(id: string | null | undefined): string {
  if (!id) return '—';
  return id.slice(-6).toUpperCase();
}

export function pluralizeUnit(unit: string, count: number): string {
  if (count <= 1) return unit;
  if (['kg', 's', 'x'].includes(unit) || /[²³]$/.test(unit)) return unit;
  if (unit.endsWith('u')) return `${unit}x`;
  return `${unit}s`;
}
