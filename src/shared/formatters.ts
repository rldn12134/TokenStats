export type NumberFormat = 'compact' | 'full';

export interface CurrencyInfo {
  symbol: string;
  rate: number;
  digits: number;
}

/** Same static rates token-monitor ships with (USD based). */
export const CURRENCIES = {
  USD: { symbol: '$', rate: 1, digits: 2 },
  AUD: { symbol: 'A$', rate: 1.44, digits: 2 },
  BRL: { symbol: 'R$', rate: 5.51, digits: 2 },
  CAD: { symbol: 'CA$', rate: 1.41, digits: 2 },
  CHF: { symbol: 'CHF ', rate: 0.82, digits: 2 },
  CNY: { symbol: '¥', rate: 6.8, digits: 2 },
  EUR: { symbol: '€', rate: 0.89, digits: 2 },
  GBP: { symbol: '£', rate: 0.74, digits: 2 },
  HKD: { symbol: 'HK$', rate: 7.8, digits: 2 },
  INR: { symbol: '₹', rate: 93.62, digits: 2 },
  JPY: { symbol: 'JP¥', rate: 158, digits: 0 },
  KRW: { symbol: '₩', rate: 1380, digits: 0 },
  SGD: { symbol: 'S$', rate: 1.28, digits: 2 },
  TWD: { symbol: 'NT$', rate: 31.5, digits: 2 }
} as const satisfies Record<string, CurrencyInfo>;

export type CurrencyCode = keyof typeof CURRENCIES;
export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[];

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && Object.hasOwn(CURRENCIES, value);
}

export function normalizeCurrency(value: unknown): CurrencyCode {
  const code = String(value ?? '').trim().toUpperCase();
  return isCurrencyCode(code) ? code : 'USD';
}

const UNITS = [
  { divisor: 1e12, suffix: 'T' },
  { divisor: 1e9, suffix: 'B' },
  { divisor: 1e6, suffix: 'M' },
  { divisor: 1e3, suffix: 'K' }
];

function stripTrailingZeros(value: string): string {
  return value.includes('.') ? value.replace(/\.?0+$/, '') : value;
}

/** 1234 -> 1.2K, 999_950 -> 1M, 1_500_000_000 -> 1.5B */
export function formatCompactNumber(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(num);
  let index = UNITS.findIndex((unit) => abs >= unit.divisor);
  if (index < 0) return String(Math.round(num));
  let display = (num / UNITS[index].divisor).toFixed(1);
  if (Math.abs(Number(display)) >= 1000 && index > 0) {
    index -= 1;
    display = (num / UNITS[index].divisor).toFixed(1);
  }
  return `${stripTrailingZeros(display)}${UNITS[index].suffix}`;
}

export function formatFullNumber(value: number, digits = 0): string {
  const num = Number.isFinite(value) ? value : 0;
  return num.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function formatTokens(value: number, format: NumberFormat = 'compact'): string {
  const tokens = Math.max(0, Math.round(Number(value) || 0));
  return format === 'full' ? formatFullNumber(tokens) : formatCompactNumber(tokens);
}

export function convertUsd(usd: number, currency: CurrencyCode): number {
  return (Number(usd) || 0) * CURRENCIES[currency].rate;
}

export function formatCost(usd: number, currency: CurrencyCode = 'USD', format: NumberFormat = 'full'): string {
  const info = CURRENCIES[currency];
  const amount = convertUsd(usd, currency);
  if (format === 'compact' && Math.abs(amount) >= 1000) {
    return `${info.symbol}${formatCompactNumber(amount)}`;
  }
  return `${info.symbol}${formatFullNumber(amount, info.digits)}`;
}

/** 0 -> "0m", 59_000 -> "<1m", 5_400_000 -> "1h 30m", 90_000_000 -> "25h" */
export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '—';
  const value = Math.max(0, ms);
  if (value === 0) return '0m';
  const totalMinutes = Math.floor(value / 60_000);
  if (totalMinutes < 1) return '<1m';
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (hours >= 100 || minutes === 0) return `${formatFullNumber(hours)}h`;
  return `${hours}h ${minutes}m`;
}

export function formatPercent(share: number): string {
  const pct = (Number(share) || 0) * 100;
  if (pct > 0 && pct < 0.1) return '<0.1%';
  return `${stripTrailingZeros(pct.toFixed(1))}%`;
}
