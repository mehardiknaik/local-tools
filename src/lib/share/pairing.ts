/** Short codes for pairing two devices on different networks, e.g. "tiger-maple-42". */

const WORDS = [
  'acorn',
  'amber',
  'apple',
  'arrow',
  'atlas',
  'badge',
  'bagel',
  'banjo',
  'basil',
  'beach',
  'berry',
  'bison',
  'blaze',
  'bloom',
  'brook',
  'cabin',
  'camel',
  'candy',
  'canoe',
  'cedar',
  'cherry',
  'chess',
  'cider',
  'cloud',
  'clover',
  'comet',
  'coral',
  'crane',
  'crown',
  'daisy',
  'delta',
  'dingo',
  'dolphin',
  'dragon',
  'eagle',
  'ember',
  'falcon',
  'fern',
  'finch',
  'flame',
  'forest',
  'fox',
  'frost',
  'garden',
  'gecko',
  'ginger',
  'globe',
  'grape',
  'harbor',
  'hazel',
  'heron',
  'honey',
  'igloo',
  'island',
  'jaguar',
  'jelly',
  'kayak',
  'kite',
  'koala',
  'lagoon',
  'lemon',
  'lily',
  'lotus',
  'mango',
  'maple',
  'meadow',
  'melon',
  'mint',
  'moose',
  'nectar',
  'ocean',
  'olive',
  'orbit',
  'otter',
  'panda',
  'peach',
  'pebble',
  'piano',
  'pine',
  'planet',
  'plum',
  'poppy',
  'quartz',
  'rabbit',
  'raven',
  'river',
  'robin',
  'rocket',
  'ruby',
  'salmon',
  'shell',
  'sloth',
  'spice',
  'star',
  'storm',
  'summit',
  'swan',
  'tango',
  'tiger',
  'tulip',
  'turtle',
  'velvet',
  'violin',
  'walnut',
  'whale',
  'willow',
  'zebra',
  'zinnia'
];

/** How long a code stays usable. */
export const PAIRING_TTL_MS = 10 * 60_000;

const pick = (byte: number) => WORDS[byte % WORDS.length];

export function generateCode(): string {
  const [a, b, n] = crypto.getRandomValues(new Uint8Array(3));
  return `${pick(a)}-${pick(b)}-${10 + (n % 90)}`;
}

/** Tidy a typed code, or null if it can't be one. Also accepts a pairing link. */
export function normalizeCode(input: string): string | null {
  const fromLink = /#pair=([a-z0-9-]+)/i.exec(input)?.[1];
  const parts = (fromLink ?? input)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  if (parts.length !== 3) return null;
  const [a, b, n] = parts;
  if (!WORDS.includes(a) || !WORDS.includes(b) || !/^\d{2}$/.test(n)) return null;
  return `${a}-${b}-${n}`;
}

/** Link that opens the same tool and pairs straight away. The code stays in the fragment. */
export const pairingLink = (pageUrl: string, code: string) =>
  `${pageUrl.split('#')[0]}#pair=${code}`;

/** Code from the current page's `#pair=` fragment. */
export const codeFromLocation = () =>
  typeof window === 'undefined' ? null : normalizeCode(window.location.hash);

export function clearCodeFromLocation() {
  if (window.location.hash) {
    history.replaceState(history.state, '', window.location.pathname + window.location.search);
  }
}
