/**
 * Signalling rooms. Devices find each other in a room, then exchange one WebRTC
 * offer and answer through it. Every message is AES-GCM encrypted with a key
 * made from the room's secret, so the broker sees only noise on an opaque topic.
 *
 * - Nearby room: secret is the public IP address, so devices on the same
 *   network (behind the same router) find each other with no setup.
 * - Pairing room: secret is a short code, for devices on different networks.
 */
import { readProfile, type Profile } from './device';
import { connectMqtt, MQTT_BROKERS, type MqttClient } from './mqtt';
import { ICE_SERVERS } from './peer';
import { newId } from './protocol';

const NAMESPACE = 'localtools/v1';
/** Hello again this often, so devices that missed one still find each other. */
const ANNOUNCE_INTERVAL_MS = 8000;
const RECONNECT_DELAY_MS = 5000;
const SEEN_LIMIT = 500;

const enc = new TextEncoder();
const dec = new TextDecoder();

const hex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = (text: string) => crypto.subtle.digest('SHA-256', enc.encode(text));

const toBase64 = (bytes: Uint8Array) => {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

// ── Bus: one connection to each broker, shared by every room ─────────────────

type TopicHandler = (payload: string) => void;

/**
 * Connects to every broker that answers and publishes to all of them, so two
 * devices meet even if one broker is down for one of them. Duplicates are
 * dropped by message id.
 */
export class SignalBus {
  private clients = new Map<string, MqttClient>();
  private topics = new Map<string, TopicHandler>();
  private seen = new Set<string>();
  private closed = false;

  /** Resolves once at least one broker is connected. */
  async connect(): Promise<void> {
    const results = await Promise.allSettled(MQTT_BROKERS.map((url) => this.connectTo(url)));
    if (!results.some((r) => r.status === 'fulfilled')) {
      throw new Error("Couldn't reach a signalling server. Check your internet connection.");
    }
  }

  private async connectTo(url: string): Promise<void> {
    const client = await connectMqtt(
      (topic, payload) => this.receive(topic, payload),
      () => {
        this.clients.delete(url);
        if (!this.closed)
          setTimeout(() => void this.connectTo(url).catch(() => {}), RECONNECT_DELAY_MS);
      },
      [url]
    );
    if (this.closed) return client.close();
    this.clients.set(url, client);
    for (const topic of this.topics.keys()) client.subscribe(topic);
  }

  private receive(topic: string, payload: string) {
    let envelope: { id: string; data: string };
    try {
      envelope = JSON.parse(payload);
    } catch {
      return;
    }
    if (!envelope?.id || this.seen.has(envelope.id)) return;
    this.seen.add(envelope.id);
    if (this.seen.size > SEEN_LIMIT) this.seen.delete(this.seen.values().next().value!);
    this.topics.get(topic)?.(envelope.data);
  }

  subscribe(topic: string, handler: TopicHandler) {
    this.topics.set(topic, handler);
    for (const client of this.clients.values()) client.subscribe(topic);
  }

  /** Stop handling a topic. The broker subscription stays until disconnect: messages are ignored. */
  unsubscribe(topic: string) {
    this.topics.delete(topic);
  }

  publish(topic: string, data: string) {
    const payload = JSON.stringify({ id: newId(), data });
    for (const client of this.clients.values()) client.publish(topic, payload);
  }

  get connected() {
    return this.clients.size > 0;
  }

  close() {
    this.closed = true;
    for (const client of this.clients.values()) client.close();
    this.clients.clear();
    this.topics.clear();
  }
}

// ── Room ─────────────────────────────────────────────────────────────────────

export type RoomKind = 'nearby' | 'pairing';

type Signal =
  | { kind: 'hello'; from: string; profile: Profile }
  | { kind: 'offer'; from: string; profile: Profile; sdp: string }
  | { kind: 'answer'; from: string; sdp: string }
  | { kind: 'bye'; from: string };

export interface RoomHandlers {
  onHello: (peerId: string, profile: Profile) => void;
  /** Return the answer SDP, or null to ignore the offer. */
  onOffer: (peerId: string, profile: Profile, sdp: string) => Promise<string | null>;
  onAnswer: (peerId: string, sdp: string) => void;
  onBye: (peerId: string) => void;
}

export class SignalRoom {
  private topic = '';
  private key: CryptoKey | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private left = false;

  constructor(
    readonly kind: RoomKind,
    private readonly secret: string,
    private readonly bus: SignalBus,
    private readonly selfId: string,
    private readonly profile: () => Profile,
    private readonly handlers: RoomHandlers
  ) {}

  async join() {
    const [topic, key] = await Promise.all([
      sha256(`${NAMESPACE}:topic:${this.secret}`),
      sha256(`${NAMESPACE}:key:${this.secret}`)
    ]);
    this.topic = `${NAMESPACE}/${hex(topic).slice(0, 32)}`;
    this.key = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt', 'decrypt']);
    if (this.left) return;
    const onData = (data: string) => void this.receive(data);
    this.bus.subscribe(`${this.topic}/all`, onData);
    this.bus.subscribe(`${this.topic}/${this.selfId}`, onData);
    this.announce();
    this.timer = setInterval(() => this.announce(), ANNOUNCE_INTERVAL_MS);
  }

  private async encrypt(signal: Signal): Promise<string> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      this.key!,
      enc.encode(JSON.stringify(signal))
    );
    const out = new Uint8Array(iv.length + data.byteLength);
    out.set(iv);
    out.set(new Uint8Array(data), iv.length);
    return toBase64(out);
  }

  private async decrypt(data: string): Promise<Signal | null> {
    try {
      const bytes = fromBase64(data);
      const plain = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: bytes.subarray(0, 12) },
        this.key!,
        bytes.subarray(12)
      );
      return JSON.parse(dec.decode(plain)) as Signal;
    } catch {
      return null;
    }
  }

  private async send(signal: Signal, to?: string) {
    if (!this.key || this.left) return;
    this.bus.publish(`${this.topic}/${to ?? 'all'}`, await this.encrypt(signal));
  }

  private async receive(data: string) {
    const signal = await this.decrypt(data);
    if (!signal || signal.from === this.selfId || this.left) return;
    switch (signal.kind) {
      case 'hello':
        this.handlers.onHello(signal.from, readProfile(signal.profile));
        break;
      case 'offer': {
        const sdp = await this.handlers.onOffer(
          signal.from,
          readProfile(signal.profile),
          signal.sdp
        );
        if (sdp) void this.send({ kind: 'answer', from: this.selfId, sdp }, signal.from);
        break;
      }
      case 'answer':
        this.handlers.onAnswer(signal.from, signal.sdp);
        break;
      case 'bye':
        this.handlers.onBye(signal.from);
        break;
    }
  }

  /** Say hello to everyone in the room, or to one device. */
  announce(to?: string) {
    void this.send({ kind: 'hello', from: this.selfId, profile: this.profile() }, to);
  }

  offer(to: string, sdp: string) {
    void this.send({ kind: 'offer', from: this.selfId, profile: this.profile(), sdp }, to);
  }

  leave() {
    if (this.left) return;
    void this.send({ kind: 'bye', from: this.selfId });
    this.left = true;
    clearInterval(this.timer);
    if (this.topic) {
      this.bus.unsubscribe(`${this.topic}/all`);
      this.bus.unsubscribe(`${this.topic}/${this.selfId}`);
    }
  }
}

// ── Public address, for the nearby room ──────────────────────────────────────

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

/** Public IPv4 from a server-reflexive ICE candidate, or null for any other candidate. */
export function publicIpFromCandidate(candidate: string): string | null {
  const parts = candidate.replace(/^a=/, '').trim().split(/\s+/);
  const typ = parts.indexOf('typ');
  if (typ === -1 || parts[typ + 1] !== 'srflx') return null;
  return IPV4.test(parts[4] ?? '') ? parts[4] : null;
}

/**
 * This device's public IPv4, learned from STUN. Null if none arrives in time
 * (offline, STUN blocked, or an IPv6-only network).
 */
export function discoverPublicIp(timeoutMs = 5000): Promise<string | null> {
  return new Promise((resolve) => {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    let settled = false;
    const finish = (ip: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      pc.close();
      resolve(ip);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    pc.onicecandidate = (e) => {
      if (!e.candidate) return finish(null);
      const ip = publicIpFromCandidate(e.candidate.candidate);
      if (ip) finish(ip);
    };
    pc.createDataChannel('probe');
    pc.createOffer()
      .then((offer) => pc.setLocalDescription(offer))
      .catch(() => finish(null));
  });
}
