// Money helpers — all arithmetic is done in integer cents to avoid float drift.

export function parseAmount(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const normalized = value.trim().replace(/\s/g, '').replace(',', '.');
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function toCents(value: string | number | null | undefined): number {
  const parsed = parseAmount(value);
  if (parsed === null) return 0;
  return Math.round(parsed * 100);
}

export function fromCents(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.round(cents));
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}${whole}.${frac}`;
}

/** Normalise any input to a two-decimal string ("150" -> "150.00"), or null when invalid. */
export function toDecimalString(value: string | number | null | undefined): string | null {
  const parsed = parseAmount(value);
  if (parsed === null) return null;
  return fromCents(Math.round(parsed * 100));
}

export function addAmounts(...values: (string | number | null | undefined)[]): string {
  return fromCents(values.reduce<number>((sum, v) => sum + toCents(v), 0));
}

export function subtractAmounts(a: string | number | null | undefined, b: string | number | null | undefined): string {
  return fromCents(toCents(a) - toCents(b));
}

export function multiplyAmount(unitPrice: string | number | null | undefined, quantity: number): string {
  const unitCents = toCents(unitPrice);
  return fromCents(Math.round(unitCents * quantity));
}

export function sumCents(values: (string | number | null | undefined)[]): number {
  return values.reduce<number>((sum, v) => sum + toCents(v), 0);
}

/** Positive, negative or zero comparison in cents. */
export function compareAmounts(a: string | number | null | undefined, b: string | number | null | undefined): number {
  return toCents(a) - toCents(b);
}

/** Parse a quantity string/number to a number; returns null when invalid. */
export function parseQuantity(value: string | number | null | undefined): number | null {
  const parsed = parseAmount(value);
  if (parsed === null) return null;
  return parsed;
}
