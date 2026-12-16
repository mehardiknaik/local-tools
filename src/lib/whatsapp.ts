import { useSyncExternalStore } from 'react';

/** Click-to-chat links (https://wa.me) and the list of recent chats kept in localStorage. */

export interface Country {
  code: string;
  name: string;
}

/** Calling codes offered in the picker, sorted by name. */
export const COUNTRIES: Country[] = [
  { code: '61', name: 'Australia' },
  { code: '973', name: 'Bahrain' },
  { code: '880', name: 'Bangladesh' },
  { code: '32', name: 'Belgium' },
  { code: '55', name: 'Brazil' },
  { code: '45', name: 'Denmark' },
  { code: '268', name: 'Eswatini' },
  { code: '358', name: 'Finland' },
  { code: '33', name: 'France' },
  { code: '49', name: 'Germany' },
  { code: '852', name: 'Hong Kong' },
  { code: '91', name: 'India' },
  { code: '62', name: 'Indonesia' },
  { code: '353', name: 'Ireland' },
  { code: '39', name: 'Italy' },
  { code: '81', name: 'Japan' },
  { code: '254', name: 'Kenya' },
  { code: '965', name: 'Kuwait' },
  { code: '60', name: 'Malaysia' },
  { code: '52', name: 'Mexico' },
  { code: '977', name: 'Nepal' },
  { code: '31', name: 'Netherlands' },
  { code: '64', name: 'New Zealand' },
  { code: '234', name: 'Nigeria' },
  { code: '47', name: 'Norway' },
  { code: '968', name: 'Oman' },
  { code: '92', name: 'Pakistan' },
  { code: '63', name: 'Philippines' },
  { code: '974', name: 'Qatar' },
  { code: '966', name: 'Saudi Arabia' },
  { code: '65', name: 'Singapore' },
  { code: '27', name: 'South Africa' },
  { code: '34', name: 'Spain' },
  { code: '94', name: 'Sri Lanka' },
  { code: '41', name: 'Switzerland' },
  { code: '66', name: 'Thailand' },
  { code: '971', name: 'United Arab Emirates' },
  { code: '44', name: 'United Kingdom' },
  { code: '1', name: 'United States / Canada' }
];

export const DEFAULT_COUNTRY = '91';

/** E.164: at most 15 digits, country code included. */
const MAX_DIGITS = 15;
const MIN_DIGITS = 7;

/**
 * Full international number (digits only) from what was typed.
 * A number typed with a leading + or 00 already holds its country code, so
 * the picked one is ignored. A national trunk 0 (e.g. 098…) is dropped.
 * Returns null when the result cannot be a phone number.
 */
export function toInternational(countryCode: string, typed: string): string | null {
  const trimmed = typed.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return null;
  let full: string;
  if (trimmed.startsWith('+')) full = digits;
  else if (digits.startsWith('00')) full = digits.slice(2);
  else full = countryCode + digits.replace(/^0+/, '');
  return full.length >= MIN_DIGITS && full.length <= MAX_DIGITS ? full : null;
}

export function chatLink(number: string, message: string): string {
  const text = message.trim();
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export interface RecentChat {
  /** Full international number, digits only. */
  number: string;
  message: string;
  /** Epoch ms. */
  at: number;
}

const RECENT_KEY = 'local-tools:whatsapp-recent';
const COUNTRY_KEY = 'local-tools:whatsapp-country';
const MAX_RECENT = 50;
const NO_RECENT: RecentChat[] = [];

function isRecent(value: unknown): value is RecentChat {
  const v = value as RecentChat;
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof v.number === 'string' &&
    typeof v.message === 'string' &&
    typeof v.at === 'number'
  );
}

function readRecent(): RecentChat[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isRecent) : NO_RECENT;
  } catch {
    return NO_RECENT;
  }
}

function readCountry(): string {
  try {
    const code = localStorage.getItem(COUNTRY_KEY);
    return code && COUNTRIES.some((c) => c.code === code) ? code : DEFAULT_COUNTRY;
  } catch {
    return DEFAULT_COUNTRY;
  }
}

// Snapshots are cached so useSyncExternalStore gets the same array until it changes.
let recentCache: RecentChat[] | null = null;
let countryCache: string | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  // Another tab changed the list: read it again.
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === RECENT_KEY || e.key === COUNTRY_KEY) {
      recentCache = null;
      countryCache = null;
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
};

const getRecent = () => (recentCache ??= readRecent());
const getCountry = () => (countryCache ??= readCountry());

/** Recent chats, newest first; empty while prerendering. */
export const useRecent = () => useSyncExternalStore(subscribe, getRecent, () => NO_RECENT);

/** Last picked country code; the default while prerendering. */
export const useCountry = () => useSyncExternalStore(subscribe, getCountry, () => DEFAULT_COUNTRY);

export function setRecent(list: RecentChat[]): void {
  recentCache = list.slice(0, MAX_RECENT);
  try {
    if (recentCache.length) localStorage.setItem(RECENT_KEY, JSON.stringify(recentCache));
    else localStorage.removeItem(RECENT_KEY);
  } catch {
    // Storage full or blocked: the list lasts until the page is closed.
  }
  notify();
}

export function setCountry(code: string): void {
  countryCache = code;
  try {
    localStorage.setItem(COUNTRY_KEY, code);
  } catch {
    // Storage blocked: the choice lasts until the page is closed.
  }
  notify();
}

/** Newest first; the same number and message move to the top instead of repeating. */
export function addRecent(list: RecentChat[], chat: RecentChat): RecentChat[] {
  const rest = list.filter((c) => c.number !== chat.number || c.message !== chat.message);
  return [chat, ...rest];
}

/** "+91 9876543210" when the code is a known one, else "+919876543210". */
export function formatNumber(number: string): string {
  const match = COUNTRIES.map((c) => c.code)
    .sort((a, b) => b.length - a.length)
    .find((code) => number.startsWith(code));
  return match ? `+${match} ${number.slice(match.length)}` : `+${number}`;
}

const rtf =
  typeof Intl !== 'undefined' ? new Intl.RelativeTimeFormat('en', { numeric: 'auto' }) : null;

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60]
];

export function timeAgo(at: number, now = Date.now()): string {
  const seconds = Math.round((at - now) / 1000);
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return rtf?.format(Math.round(seconds / size), unit) ?? '';
  }
  return 'just now';
}
