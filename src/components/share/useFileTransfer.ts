import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MAX_TEXT_LENGTH,
  newId,
  readChunks,
  type FileMeta,
  type Message
} from '@/lib/share/protocol';
import type { ShareSessionState, ToolHandlers } from './useShareSession';

export type TransferStatus =
  /** Incoming, waiting for this side to accept or decline. */
  | 'offered'
  /** Outgoing, waiting for the other side to accept. */
  | 'waiting'
  | 'active'
  | 'done'
  | 'declined'
  | 'cancelled'
  | 'error';

export interface ReceivedFile {
  name: string;
  size: number;
  type: string;
  url: string;
}

export interface Transfer {
  kind: 'files';
  id: string;
  peerId: string;
  peerName: string;
  direction: 'out' | 'in';
  /** When it started, ms since epoch. */
  at: number;
  files: FileMeta[];
  total: number;
  bytes: number;
  status: TransferStatus;
  message?: string;
  /** Finished files: received ones, or previews of sent images. */
  received: ReceivedFile[];
}

export interface Note {
  kind: 'text';
  id: string;
  peerId: string;
  peerName: string;
  direction: 'out' | 'in';
  at: number;
  text: string;
}

export type Item = Transfer | Note;

interface Incoming {
  id: string;
  files: FileMeta[];
  index: number;
  fileBytes: number;
  bytes: number;
  parts: ArrayBuffer[];
}

/** Progress updates on screen at most this often. */
const PROGRESS_INTERVAL_MS = 150;

const metaOf = (file: File): FileMeta => ({
  name: file.name,
  size: file.size,
  type: file.type || 'application/octet-stream'
});

const sum = (files: FileMeta[]) => files.reduce((total, f) => total + f.size, 0);

/**
 * Files and text with any connected device: offers, accept / decline, chunked
 * sending with progress. One incoming transfer per device at a time.
 */
export function useFileTransfer(share: ShareSessionState) {
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);

  /** Replies a sender is waiting for: files-answer and files-done. */
  const waiters = useRef(new Map<string, (message: Message | null) => void>());
  const stopped = useRef(new Set<string>());
  const incoming = useRef(new Map<string, Incoming>());
  const lastProgress = useRef(0);
  const urls = useRef<string[]>([]);

  const session = () => share.sessionRef.current;
  const peerName = (peerId: string) => session()?.peer(peerId)?.name ?? 'The other device';

  const update = useCallback(
    (id: string, patch: Partial<Transfer> | ((t: Transfer) => Partial<Transfer>)) => {
      setTransfers((list) =>
        list.map((t) =>
          t.id === id ? { ...t, ...(typeof patch === 'function' ? patch(t) : patch) } : t
        )
      );
    },
    []
  );

  useEffect(
    () => () => {
      urls.current.forEach((url) => URL.revokeObjectURL(url));
    },
    []
  );

  const objectUrl = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    urls.current.push(url);
    return url;
  };

  const wait = (key: string) =>
    new Promise<Message | null>((resolve) => {
      waiters.current.set(key, resolve);
    });

  const wake = (key: string, message: Message | null) => {
    const resolve = waiters.current.get(key);
    waiters.current.delete(key);
    resolve?.(message);
  };

  const throttled = () => {
    const now = performance.now();
    if (now - lastProgress.current < PROGRESS_INTERVAL_MS) return false;
    lastProgress.current = now;
    return true;
  };

  // ── Sending ────────────────────────────────────────────────────────────────

  const sendFiles = async (peerId: string, files: File[]) => {
    const link = session()?.link(peerId);
    if (!link || !files.length) return;
    const id = newId();
    const meta = files.map(metaOf);
    const name = peerName(peerId);
    setTransfers((list) => [
      ...list,
      {
        kind: 'files',
        id,
        peerId,
        peerName: name,
        direction: 'out',
        at: Date.now(),
        files: meta,
        total: sum(meta),
        bytes: 0,
        status: 'waiting',
        // Show what was sent, e.g. image previews in chat.
        received: files.map((f, i) => ({ ...meta[i], url: objectUrl(f) }))
      }
    ]);

    const answered = wait(`${peerId}:answer:${id}`);
    link.send({ type: 'files-offer', id, files: meta });
    const answer = await answered;
    if (answer?.type !== 'files-answer' || !answer.accept) {
      if (answer?.type === 'files-answer')
        update(id, { status: 'declined', message: `${name} declined.` });
      return;
    }

    update(id, { status: 'active' });
    const finished = wait(`${peerId}:done:${id}`);
    let bytes = 0;
    try {
      for (const file of files) {
        for await (const chunk of readChunks(file)) {
          if (stopped.current.has(id)) return;
          await link.sendBinary(chunk);
          bytes += chunk.byteLength;
          if (throttled()) update(id, { bytes });
        }
      }
      update(id, { bytes });
      const done = await finished;
      if (done?.type === 'files-done') update(id, { status: 'done', message: `Sent to ${name}.` });
    } catch (e) {
      update(id, {
        status: 'error',
        message: e instanceof Error ? e.message : 'The transfer failed.'
      });
    }
  };

  const sendText = (peerId: string, text: string) => {
    const link = session()?.link(peerId);
    const clean = text.slice(0, MAX_TEXT_LENGTH);
    if (!link || !clean.trim()) return false;
    const id = newId();
    const at = Date.now();
    link.send({ type: 'text', id, text: clean, at });
    setNotes((list) => [
      ...list,
      { kind: 'text', id, peerId, peerName: peerName(peerId), direction: 'out', at, text: clean }
    ]);
    return true;
  };

  const cancel = (t: Transfer) => {
    session()?.send(t.peerId, { type: 'files-cancel', id: t.id });
    if (t.direction === 'out') {
      stopped.current.add(t.id);
      wake(`${t.peerId}:answer:${t.id}`, null);
      wake(`${t.peerId}:done:${t.id}`, null);
    } else if (incoming.current.get(t.peerId)?.id === t.id) {
      incoming.current.delete(t.peerId);
    }
    update(t.id, { status: 'cancelled', message: 'Cancelled.' });
  };

  // ── Receiving ──────────────────────────────────────────────────────────────

  /** Finish every complete file (and empty files) of a device's incoming transfer. */
  const flush = (peerId: string, inc: Incoming) => {
    const done: ReceivedFile[] = [];
    while (inc.index < inc.files.length && inc.fileBytes >= inc.files[inc.index].size) {
      const meta = inc.files[inc.index];
      done.push({ ...meta, url: objectUrl(new Blob(inc.parts, { type: meta.type })) });
      inc.parts = [];
      inc.fileBytes = 0;
      inc.index += 1;
    }
    const complete = inc.index >= inc.files.length;
    if (done.length || complete) {
      update(inc.id, (t) => ({
        received: [...t.received, ...done],
        bytes: inc.bytes,
        ...(complete ? { status: 'done' as const, message: 'Received.' } : {})
      }));
    }
    if (complete) {
      session()?.send(peerId, { type: 'files-done', id: inc.id });
      incoming.current.delete(peerId);
    }
  };

  const answer = (t: Transfer, accept: boolean) => {
    if (t.status !== 'offered') return;
    session()?.send(t.peerId, { type: 'files-answer', id: t.id, accept });
    if (!accept) {
      update(t.id, { status: 'declined', message: 'Declined.' });
      return;
    }
    const inc: Incoming = { id: t.id, files: t.files, index: 0, fileBytes: 0, bytes: 0, parts: [] };
    incoming.current.set(t.peerId, inc);
    update(t.id, { status: 'active' });
    flush(t.peerId, inc);
  };

  const onBinary = (peerId: string, data: ArrayBuffer) => {
    const inc = incoming.current.get(peerId);
    if (!inc) return;
    inc.parts.push(data);
    inc.fileBytes += data.byteLength;
    inc.bytes += data.byteLength;
    if (inc.fileBytes >= inc.files[inc.index].size) flush(peerId, inc);
    else if (throttled()) update(inc.id, { bytes: inc.bytes });
  };

  const onMessage = (peerId: string, message: Message) => {
    const name = peerName(peerId);
    switch (message.type) {
      case 'files-offer': {
        const busy =
          incoming.current.has(peerId) ||
          transfers.some((t) => t.peerId === peerId && t.status === 'offered');
        if (busy) {
          session()?.send(peerId, { type: 'files-answer', id: message.id, accept: false });
          break;
        }
        setTransfers((list) => [
          ...list,
          {
            kind: 'files',
            id: message.id,
            peerId,
            peerName: name,
            direction: 'in',
            at: Date.now(),
            files: message.files,
            total: sum(message.files),
            bytes: 0,
            status: 'offered',
            received: []
          }
        ]);
        break;
      }
      case 'files-answer':
        wake(`${peerId}:answer:${message.id}`, message);
        break;
      case 'files-done':
        wake(`${peerId}:done:${message.id}`, message);
        break;
      case 'files-cancel':
        if (incoming.current.get(peerId)?.id === message.id) incoming.current.delete(peerId);
        stopped.current.add(message.id);
        wake(`${peerId}:answer:${message.id}`, null);
        wake(`${peerId}:done:${message.id}`, null);
        update(message.id, { status: 'cancelled', message: `${name} cancelled.` });
        break;
      case 'text':
        setNotes((list) => [
          ...list,
          {
            kind: 'text',
            id: message.id,
            peerId,
            peerName: name,
            direction: 'in',
            at: Number(message.at) || Date.now(),
            text: String(message.text).slice(0, MAX_TEXT_LENGTH)
          }
        ]);
        break;
    }
  };

  /** A device left: fail whatever was in progress with it. */
  const onPeerLeft = (peerId: string) => {
    incoming.current.delete(peerId);
    for (const key of [...waiters.current.keys()]) {
      if (key.startsWith(`${peerId}:`)) wake(key, null);
    }
    setTransfers((list) =>
      list.map((t) =>
        t.peerId === peerId && ['active', 'waiting', 'offered'].includes(t.status)
          ? { ...t, status: 'error', message: `${t.peerName} disconnected.` }
          : t
      )
    );
  };

  const clearTransfer = (id: string) => setTransfers((list) => list.filter((t) => t.id !== id));
  const clearNote = (id: string) => setNotes((list) => list.filter((n) => n.id !== id));

  const handlers: ToolHandlers = { onBinary, onMessage, onPeerLeft };

  return {
    transfers,
    notes,
    sendFiles,
    sendText,
    cancel,
    answer,
    clearTransfer,
    clearNote,
    handlers
  };
}

export type FileTransfer = ReturnType<typeof useFileTransfer>;
