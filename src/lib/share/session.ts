/**
 * A Share session: this device in its nearby room (and any pairing room), and
 * a direct connection to every other device it finds there.
 */
import type { Profile } from './device';
import { PAIRING_TTL_MS, generateCode } from './pairing';
import { PeerLink } from './peer';
import { newId, type Message } from './protocol';
import { SignalBus, SignalRoom, discoverPublicIp, type RoomKind } from './room';

/** Each tool only sees devices on the same tool: Send never lists a device that's on Call. */
export type ShareApp = 'send' | 'chat' | 'call';

/** A device that doesn't connect in this time is dropped, and tried again on its next hello. */
const CONNECT_TIMEOUT_MS = 20_000;
/** How long someone who entered a code waits for the device showing it. */
const JOIN_TIMEOUT_MS = 30_000;

export interface Peer {
  id: string;
  name: string;
  kind: Profile['kind'];
  via: RoomKind;
  /** Safety emojis: the same on both devices when nothing sits between them. */
  emojis: string[];
}

export type SessionStatus =
  | { state: 'starting' }
  | { state: 'ready' }
  /** Nearby discovery is off: no public address, or hidden on purpose. */
  | { state: 'no-nearby'; reason: 'hidden' | 'no-ip' }
  | { state: 'error'; message: string };

export type PairingEnd = 'expired' | 'not-found';

export interface SessionHandlers {
  onPeers: (peers: Peer[]) => void;
  onStatus: (status: SessionStatus) => void;
  onMessage: (peerId: string, message: Message) => void;
  onBinary: (peerId: string, data: ArrayBuffer) => void;
  onStream?: (peerId: string, stream: MediaStream) => void;
  onPeerLeft?: (peerId: string) => void;
  /** Connected through a code; show both sides the safety emojis. */
  onPaired?: (peer: Peer) => void;
  onPairingEnded?: (reason: PairingEnd) => void;
}

interface Entry {
  link: PeerLink;
  profile: Profile;
  via: RoomKind;
  open: boolean;
  emojis: string[];
  timer: ReturnType<typeof setTimeout>;
}

export class ShareSession {
  readonly selfId = newId();
  private bus = new SignalBus();
  private nearby: SignalRoom | null = null;
  private pairing: { room: SignalRoom; timer: ReturnType<typeof setTimeout> } | null = null;
  private entries = new Map<string, Entry>();
  private ip: string | null = null;
  private stopped = false;

  constructor(
    private readonly app: ShareApp,
    private profile: Profile,
    private readonly handlers: SessionHandlers
  ) {}

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  async start(visible: boolean) {
    this.handlers.onStatus({ state: 'starting' });
    // Signalling encrypts with crypto.subtle, which browsers only provide on
    // HTTPS or localhost. A plain http://192.168.x.x address will not work.
    if (!window.isSecureContext || !crypto.subtle) {
      this.handlers.onStatus({
        state: 'error',
        message:
          'This page must be opened over HTTPS (or on localhost) to find other devices. Open the HTTPS address instead.'
      });
      return;
    }
    try {
      const [ip] = await Promise.all([discoverPublicIp(), this.bus.connect()]);
      this.ip = ip;
    } catch (e) {
      this.handlers.onStatus({
        state: 'error',
        message: e instanceof Error ? e.message : String(e)
      });
      return;
    }
    if (this.stopped) return;
    await this.setVisible(visible);
  }

  /** Join or leave the room shared by every device on this network. */
  async setVisible(visible: boolean) {
    if (!visible) {
      this.nearby?.leave();
      this.nearby = null;
      for (const [id, entry] of this.entries) if (entry.via === 'nearby') this.drop(id, true);
      this.handlers.onStatus({ state: 'no-nearby', reason: 'hidden' });
      return;
    }
    if (this.nearby) return;
    if (!this.ip) {
      this.handlers.onStatus({ state: 'no-nearby', reason: 'no-ip' });
      return;
    }
    this.nearby = this.room('nearby', `nearby:${this.app}:${this.ip}`);
    await this.nearby.join();
    this.handlers.onStatus({ state: 'ready' });
  }

  stop() {
    this.stopped = true;
    for (const id of [...this.entries.keys()]) this.drop(id, true);
    this.nearby?.leave();
    this.cancelPairing();
    // Let the goodbyes go out before disconnecting.
    setTimeout(() => this.bus.close(), 300);
  }

  // ── Pairing with a code ────────────────────────────────────────────────────

  /** Show a code another device can enter; resolves with the code. */
  async startPairing(): Promise<string> {
    const code = generateCode();
    await this.openPairing(code, PAIRING_TTL_MS, 'expired');
    return code;
  }

  /** Pair using the code shown on another device. */
  async joinPairing(code: string) {
    await this.openPairing(code, JOIN_TIMEOUT_MS, 'not-found');
  }

  private async openPairing(code: string, ttl: number, onTimeout: PairingEnd) {
    this.cancelPairing();
    const room = this.room('pairing', `pair:${this.app}:${code}`);
    const timer = setTimeout(() => {
      this.cancelPairing();
      this.handlers.onPairingEnded?.(onTimeout);
    }, ttl);
    this.pairing = { room, timer };
    await room.join();
  }

  cancelPairing() {
    if (!this.pairing) return;
    clearTimeout(this.pairing.timer);
    this.pairing.room.leave();
    this.pairing = null;
  }

  /** Disconnect one device. */
  disconnect(peerId: string) {
    this.drop(peerId, true);
  }

  // ── This device ────────────────────────────────────────────────────────────

  rename(profile: Profile) {
    this.profile = profile;
    for (const entry of this.entries.values()) entry.link.send({ type: 'profile', profile });
  }

  // ── Sending ────────────────────────────────────────────────────────────────

  link(peerId: string): PeerLink | null {
    const entry = this.entries.get(peerId);
    return entry?.open ? entry.link : null;
  }

  send(peerId: string, message: Message) {
    this.link(peerId)?.send(message);
  }

  peer(peerId: string): Peer | null {
    const entry = this.entries.get(peerId);
    return entry?.open ? this.toPeer(peerId, entry) : null;
  }

  // ── Connections ────────────────────────────────────────────────────────────

  private room(kind: RoomKind, secret: string) {
    return new SignalRoom(kind, secret, this.bus, this.selfId, () => this.profile, {
      onHello: (peerId, profile) => this.onHello(kind, peerId, profile),
      onOffer: (peerId, profile, sdp) => this.onOffer(kind, peerId, profile, sdp),
      onAnswer: (peerId, sdp) =>
        void this.entries
          .get(peerId)
          ?.link.takeAnswer(sdp)
          .catch(() => {}),
      onBye: (peerId) => {
        // An open connection closes on its own; drop one still being set up.
        if (this.entries.get(peerId)?.open === false) this.drop(peerId, false);
      }
    });
  }

  private roomOf(kind: RoomKind) {
    return kind === 'nearby' ? this.nearby : (this.pairing?.room ?? null);
  }

  private onHello(kind: RoomKind, peerId: string, profile: Profile) {
    const entry = this.entries.get(peerId);
    if (entry) {
      entry.profile = profile;
      return;
    }
    const room = this.roomOf(kind);
    if (!room) return;
    // Only the device with the smaller id offers, so the two never offer at once.
    if (this.selfId < peerId) {
      const link = this.create(kind, peerId, profile);
      void link
        .makeOffer()
        .then((sdp) => room.offer(peerId, sdp))
        .catch(() => this.drop(peerId, false));
    } else {
      room.announce(peerId);
    }
  }

  private async onOffer(kind: RoomKind, peerId: string, profile: Profile, sdp: string) {
    // Offers come from the device with the smaller id.
    if (this.entries.has(peerId) || peerId > this.selfId) return null;
    const link = this.create(kind, peerId, profile);
    try {
      return await link.takeOffer(sdp);
    } catch {
      this.drop(peerId, false);
      return null;
    }
  }

  private create(via: RoomKind, peerId: string, profile: Profile): PeerLink {
    const link: PeerLink = new PeerLink(this.selfId > peerId, {
      onOpen: () => void this.opened(peerId, link),
      onClose: () => {
        if (this.entries.get(peerId)?.link === link) this.drop(peerId, false);
      },
      onMessage: (message) => {
        const entry = this.entries.get(peerId);
        if (!entry || entry.link !== link) return;
        if (message.type === 'profile') {
          entry.profile = message.profile;
          this.emitPeers();
        } else if (message.type === 'bye') {
          this.drop(peerId, false);
        } else {
          this.handlers.onMessage(peerId, message);
        }
      },
      onBinary: (data) => this.handlers.onBinary(peerId, data),
      onStream: (stream) => this.handlers.onStream?.(peerId, stream)
    });
    const timer = setTimeout(() => {
      if (!this.entries.get(peerId)?.open) this.drop(peerId, false);
    }, CONNECT_TIMEOUT_MS);
    this.entries.set(peerId, { link, profile, via, open: false, emojis: [], timer });
    return link;
  }

  private async opened(peerId: string, link: PeerLink) {
    const entry = this.entries.get(peerId);
    if (!entry || entry.link !== link) return;
    clearTimeout(entry.timer);
    entry.open = true;
    entry.emojis = await link.safetyEmojis();
    this.emitPeers();
    if (entry.via === 'pairing') {
      this.cancelPairing();
      this.handlers.onPaired?.(this.toPeer(peerId, entry));
    }
  }

  private drop(peerId: string, sayBye: boolean) {
    const entry = this.entries.get(peerId);
    if (!entry) return;
    this.entries.delete(peerId);
    clearTimeout(entry.timer);
    if (sayBye) entry.link.send({ type: 'bye' });
    entry.link.close();
    if (entry.open) {
      this.handlers.onPeerLeft?.(peerId);
      this.emitPeers();
    }
  }

  private toPeer(id: string, entry: Entry): Peer {
    return {
      id,
      name: entry.profile.name,
      kind: entry.profile.kind,
      via: entry.via,
      emojis: entry.emojis
    };
  }

  private emitPeers() {
    this.handlers.onPeers(
      [...this.entries].filter(([, e]) => e.open).map(([id, e]) => this.toPeer(id, e))
    );
  }
}
