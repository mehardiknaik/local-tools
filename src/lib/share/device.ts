export type DeviceKind = 'phone' | 'tablet' | 'computer';

export interface Profile {
  name: string;
  kind: DeviceKind;
}

export const MAX_NAME_LENGTH = 32;
const NAME_KEY = 'share-tools:name';

const ADJECTIVES = [
  'Swift',
  'Calm',
  'Bright',
  'Brave',
  'Clever',
  'Gentle',
  'Lucky',
  'Quiet',
  'Sunny',
  'Witty'
];
const ANIMALS = [
  'Otter',
  'Falcon',
  'Panda',
  'Fox',
  'Koala',
  'Dolphin',
  'Lynx',
  'Owl',
  'Tiger',
  'Heron'
];

const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];

export const cleanName = (name: string) =>
  name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH);

export function detectKind(userAgent = navigator.userAgent): DeviceKind {
  if (
    /iPad|Tablet/i.test(userAgent) ||
    (/Android/i.test(userAgent) && !/Mobile/i.test(userAgent))
  ) {
    return 'tablet';
  }
  if (/Mobi|iPhone|Android/i.test(userAgent)) return 'phone';
  return 'computer';
}

/** This device's profile: a saved name, or a new random one. Browser only. */
export function loadProfile(): Profile {
  let name = '';
  try {
    name = cleanName(localStorage.getItem(NAME_KEY) ?? '');
  } catch {
    // Storage blocked: use a name for this visit only.
  }
  if (!name) {
    name = `${pick(ADJECTIVES)} ${pick(ANIMALS)}`;
    saveName(name);
  }
  return { name, kind: detectKind() };
}

export function saveName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // Ignore: the name just won't be remembered.
  }
}

/** Accept only a well-formed profile from the other device. */
export function readProfile(value: unknown): Profile {
  const p = (value ?? {}) as Partial<Profile>;
  const kind: DeviceKind = p.kind === 'phone' || p.kind === 'tablet' ? p.kind : 'computer';
  return { name: cleanName(String(p.name ?? '')) || 'Unknown device', kind };
}
