import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { cleanName, loadProfile, saveName, type Profile } from '@/lib/share/device';
import {
  clearCodeFromLocation,
  codeFromLocation,
  normalizeCode,
  pairingLink,
  PAIRING_TTL_MS
} from '@/lib/share/pairing';
import type { Message } from '@/lib/share/protocol';
import {
  ShareSession,
  type PairingEnd,
  type Peer,
  type SessionStatus,
  type ShareApp
} from '@/lib/share/session';

export interface ToolHandlers {
  onMessage?: (peerId: string, message: Message) => void;
  onBinary?: (peerId: string, data: ArrayBuffer) => void;
  onStream?: (peerId: string, stream: MediaStream) => void;
  onPeerLeft?: (peerId: string) => void;
}

export type PairingState =
  | { step: 'idle' }
  | { step: 'starting' }
  | { step: 'showing'; code: string; link: string; expiresAt: number }
  | { step: 'joining' }
  | { step: 'ended'; reason: PairingEnd }
  | { step: 'paired'; peer: Peer };

export type PairTab = 'show' | 'enter';

// ── This device's profile, read once in the browser ──────────────────────────

let profile: Profile | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const getProfile = () => (profile ??= loadProfile());

/**
 * This device on a Share tool: finds nearby devices on its own, pairs with
 * others by code, and keeps a direct connection to each.
 */
export function useShareSession(app: ShareApp, handlers: ToolHandlers) {
  const me = useSyncExternalStore(subscribe, getProfile, () => null);
  const [status, setStatus] = useState<SessionStatus>({ state: 'starting' });
  const [peers, setPeers] = useState<Peer[]>([]);
  const [visible, setVisibleState] = useState(true);
  const [pairing, setPairing] = useState<PairingState>({ step: 'idle' });
  const [pairOpen, setPairOpen] = useState(false);
  const [pairTab, setPairTab] = useState<PairTab>('show');

  const sessionRef = useRef<ShareSession | null>(null);
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    const session = new ShareSession(app, getProfile(), {
      onPeers: setPeers,
      onStatus: setStatus,
      onMessage: (id, m) => handlersRef.current.onMessage?.(id, m),
      onBinary: (id, d) => handlersRef.current.onBinary?.(id, d),
      onStream: (id, s) => handlersRef.current.onStream?.(id, s),
      onPeerLeft: (id) => handlersRef.current.onPeerLeft?.(id),
      onPaired: (peer) => {
        setPairing({ step: 'paired', peer });
        setPairOpen(true);
      },
      onPairingEnded: (reason) => setPairing({ step: 'ended', reason })
    });
    sessionRef.current = session;
    const code = codeFromLocation();
    void session.start(true).then(() => {
      // Opened from a pairing link: pair straight away.
      if (!code || sessionRef.current !== session) return;
      clearCodeFromLocation();
      setPairing({ step: 'joining' });
      setPairTab('enter');
      setPairOpen(true);
      void session.joinPairing(code);
    });
    const onLeave = () => session.stop();
    window.addEventListener('pagehide', onLeave);
    return () => {
      window.removeEventListener('pagehide', onLeave);
      session.stop();
      if (sessionRef.current === session) sessionRef.current = null;
    };
  }, [app]);

  const rename = useCallback((name: string) => {
    const clean = cleanName(name);
    if (!clean) return;
    profile = { ...getProfile(), name: clean };
    saveName(clean);
    listeners.forEach((listener) => listener());
    sessionRef.current?.rename(profile);
  }, []);

  const setVisible = useCallback((next: boolean) => {
    setVisibleState(next);
    void sessionRef.current?.setVisible(next);
  }, []);

  const showCode = useCallback(async () => {
    const session = sessionRef.current;
    if (!session) return;
    setPairing({ step: 'starting' });
    const code = await session.startPairing();
    setPairing({
      step: 'showing',
      code,
      link: pairingLink(window.location.href, code),
      expiresAt: Date.now() + PAIRING_TTL_MS
    });
  }, []);

  const openPairing = useCallback(() => {
    setPairOpen(true);
    setPairTab('show');
    void showCode();
  }, [showCode]);

  const changeTab = useCallback(
    (tab: PairTab) => {
      setPairTab(tab);
      sessionRef.current?.cancelPairing();
      if (tab === 'show') void showCode();
      else setPairing({ step: 'idle' });
    },
    [showCode]
  );

  /** Returns false if the input isn't a code. */
  const enterCode = useCallback((input: string) => {
    const code = normalizeCode(input);
    if (!code) return false;
    setPairing({ step: 'joining' });
    void sessionRef.current?.joinPairing(code);
    return true;
  }, []);

  const closePairing = useCallback(() => {
    sessionRef.current?.cancelPairing();
    setPairOpen(false);
    setPairing({ step: 'idle' });
  }, []);

  /** The emojis didn't match: disconnect that device. */
  const rejectPaired = useCallback(() => {
    if (pairing.step === 'paired') sessionRef.current?.disconnect(pairing.peer.id);
    closePairing();
  }, [pairing, closePairing]);

  return {
    app,
    me,
    rename,
    status,
    peers,
    visible,
    setVisible,
    pairing: {
      state: pairing,
      open: pairOpen,
      tab: pairTab,
      start: openPairing,
      changeTab,
      enterCode,
      close: closePairing,
      reject: rejectPaired
    },
    /** The live session, for sending. */
    sessionRef
  };
}

export type ShareSessionState = ReturnType<typeof useShareSession>;
