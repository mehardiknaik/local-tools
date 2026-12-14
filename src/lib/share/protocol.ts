/** Messages sent as JSON over the data channel. File bytes go as binary messages in between. */
import type { Profile } from './device';

export interface FileMeta {
  name: string;
  size: number;
  type: string;
}

export interface CallState {
  muted: boolean;
  cameraOff: boolean;
  sharing: boolean;
}

export type Message =
  /** Ask to send files; the bytes follow only after `files-answer` accepts. */
  | { type: 'files-offer'; id: string; files: FileMeta[] }
  | { type: 'files-answer'; id: string; accept: boolean }
  /** Either side stops a transfer. */
  | { type: 'files-cancel'; id: string }
  /** The receiver has every byte. */
  | { type: 'files-done'; id: string }
  /** `at`: when it was sent, ms since epoch. */
  | { type: 'text'; id: string; text: string; at?: number }
  /** This device's name changed. */
  | { type: 'profile'; profile: Profile }
  /** Call media setup after the connection is open. */
  | { type: 'sdp'; description: RTCSessionDescriptionInit }
  | { type: 'call-offer'; id: string }
  | { type: 'call-answer'; id: string; accept: boolean }
  | { type: 'call-end'; id: string }
  | ({ type: 'call-state' } & CallState)
  /** The other device left on purpose. */
  | { type: 'bye' };

/** Bytes per binary message: fits one SCTP frame in every browser. */
export const CHUNK_SIZE = 16 * 1024;
/** Bytes read from disk at a time; each read is split into chunks. */
const READ_SIZE = 1024 * 1024;
/** Longest text message; data channel messages are capped around 256 KiB. */
export const MAX_TEXT_LENGTH = 50_000;

/** Read a file a block at a time, so a large file is never held in memory whole. */
export async function* readChunks(blob: Blob): AsyncGenerator<ArrayBuffer> {
  for (let start = 0; start < blob.size; start += READ_SIZE) {
    const buffer = await blob.slice(start, start + READ_SIZE).arrayBuffer();
    for (let offset = 0; offset < buffer.byteLength; offset += CHUNK_SIZE) {
      yield buffer.slice(offset, offset + CHUNK_SIZE);
    }
  }
}

/**
 * Random UUID (v4). crypto.randomUUID only exists in secure contexts (HTTPS or
 * localhost) and newer browsers, so fall back to crypto.getRandomValues, which
 * works everywhere.
 */
export const newId = (): string => {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // variant 10
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
