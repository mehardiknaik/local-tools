/**
 * One direct WebRTC connection to one other device: a data channel for files,
 * text and control messages, plus camera and microphone tracks during calls.
 * Everything on it is end-to-end encrypted by WebRTC (DTLS / SRTP).
 */
import type { Message } from './protocol';

/** Public STUN servers: only used to learn this device's public address. No TURN relay. */
export const ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: 'stun:stun.cloudflare.com:3478' }
];

/** Longest wait for network addresses before an offer or answer is sent with what was found. */
const ICE_GATHER_TIMEOUT_MS = 3000;
/** Pause sending while more than this is queued in the data channel. */
const BUFFER_HIGH = 4 * 1024 * 1024;
const BUFFER_LOW = 1024 * 1024;

export interface PeerLinkHandlers {
  onOpen: () => void;
  /** The connection closed or failed. */
  onClose: () => void;
  onMessage: (message: Message) => void;
  onBinary: (data: ArrayBuffer) => void;
  /** The other device's camera and microphone (the same stream, updated, during a call). */
  onStream: (stream: MediaStream) => void;
}

function waitForIce(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      pc.removeEventListener('icegatheringstatechange', check);
      resolve();
    };
    const check = () => {
      if (pc.iceGatheringState === 'complete') done();
    };
    const timer = setTimeout(done, ICE_GATHER_TIMEOUT_MS);
    pc.addEventListener('icegatheringstatechange', check);
  });
}

const fingerprint = (sdp = '') =>
  /a=fingerprint:\S+ ([0-9A-F:]+)/i.exec(sdp)?.[1]?.toUpperCase() ?? '';

const EMOJIS = [
  '🐶',
  '🐱',
  '🦊',
  '🐻',
  '🐼',
  '🐨',
  '🐯',
  '🦁',
  '🐮',
  '🐷',
  '🐸',
  '🐵',
  '🐔',
  '🐧',
  '🐦',
  '🦉',
  '🐝',
  '🦋',
  '🐢',
  '🐙',
  '🦀',
  '🐬',
  '🐳',
  '🦄',
  '🌵',
  '🌲',
  '🌻',
  '🍄',
  '🌙',
  '⭐',
  '🔥',
  '🌈',
  '🍎',
  '🍋',
  '🍉',
  '🍇',
  '🍓',
  '🍒',
  '🥑',
  '🥕',
  '🌽',
  '🍕',
  '🍩',
  '🍪',
  '🎂',
  '☕',
  '⚽',
  '🏀',
  '🎸',
  '🎹',
  '🎲',
  '🚀',
  '🚲',
  '⛵',
  '🏠',
  '🔑',
  '💡',
  '📚',
  '✏️',
  '📎',
  '🔔',
  '🎁',
  '⏰',
  '🧭'
];

export class PeerLink {
  readonly pc: RTCPeerConnection;
  private channel: RTCDataChannel | null = null;
  private closed = false;
  private opened = false;
  private remote = new MediaStream();
  /** Camera and microphone to send once the other side's call offer arrives. */
  private pendingStream: MediaStream | null = null;

  constructor(
    /** This side gives way when both renegotiate at once. */
    private readonly polite: boolean,
    private readonly handlers: PeerLinkHandlers
  ) {
    this.pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.pc.addEventListener('datachannel', (e) => this.attach(e.channel));
    this.pc.addEventListener('track', (e) => {
      if (!this.remote.getTracks().includes(e.track)) this.remote.addTrack(e.track);
      e.track.addEventListener('ended', () => this.remote.removeTrack(e.track));
      this.handlers.onStream(this.remote);
    });
    this.pc.addEventListener('connectionstatechange', () => {
      if (this.pc.connectionState === 'failed' || this.pc.connectionState === 'closed')
        this.close();
    });
  }

  private attach(channel: RTCDataChannel) {
    this.channel = channel;
    channel.binaryType = 'arraybuffer';
    channel.bufferedAmountLowThreshold = BUFFER_LOW;
    channel.addEventListener('open', () => {
      this.opened = true;
      this.handlers.onOpen();
    });
    channel.addEventListener('close', () => this.close());
    channel.addEventListener('message', (e: MessageEvent<string | ArrayBuffer>) => {
      if (typeof e.data !== 'string') return this.handlers.onBinary(e.data);
      let message: Message;
      try {
        message = JSON.parse(e.data) as Message;
      } catch {
        return;
      }
      if (message.type === 'sdp') void this.onRemoteDescription(message.description);
      else this.handlers.onMessage(message);
    });
  }

  // ── First connection, set up through the signalling room ──────────────────

  /** Offering side: the offer SDP, with network addresses. */
  async makeOffer(): Promise<string> {
    this.attach(this.pc.createDataChannel('share', { ordered: true }));
    await this.pc.setLocalDescription(await this.pc.createOffer());
    await waitForIce(this.pc);
    return this.pc.localDescription!.sdp;
  }

  /** Answering side: the answer SDP for an offer. */
  async takeOffer(sdp: string): Promise<string> {
    await this.pc.setRemoteDescription({ type: 'offer', sdp });
    await this.pc.setLocalDescription(await this.pc.createAnswer());
    await waitForIce(this.pc);
    return this.pc.localDescription!.sdp;
  }

  async takeAnswer(sdp: string) {
    if (this.pc.signalingState === 'have-local-offer') {
      await this.pc.setRemoteDescription({ type: 'answer', sdp });
    }
  }

  // ── Calls: media added and removed over the open data channel ─────────────

  private async renegotiate() {
    await this.pc.setLocalDescription(await this.pc.createOffer());
    this.send({ type: 'sdp', description: this.pc.localDescription!.toJSON() });
  }

  private async onRemoteDescription(description: RTCSessionDescriptionInit) {
    const collision = description.type === 'offer' && this.pc.signalingState !== 'stable';
    if (collision && !this.polite) return; // the other side gives way
    if (collision) await this.pc.setLocalDescription({ type: 'rollback' });
    await this.pc.setRemoteDescription(description);
    if (description.type === 'offer') {
      if (this.pendingStream) {
        this.attachStream(this.pendingStream);
        this.pendingStream = null;
      }
      await this.pc.setLocalDescription(await this.pc.createAnswer());
      this.send({ type: 'sdp', description: this.pc.localDescription!.toJSON() });
    }
  }

  /** Put `stream`'s tracks on the connection, reusing idle transceivers from earlier calls. */
  private attachStream(stream: MediaStream) {
    for (const track of stream.getTracks()) {
      const idle = this.pc
        .getTransceivers()
        .find((t) => t.receiver.track.kind === track.kind && !t.sender.track && t.currentDirection !== 'stopped');
      if (idle) {
        void idle.sender.replaceTrack(track);
        idle.direction = 'sendrecv';
      } else {
        this.pc.addTrack(track, stream);
      }
    }
  }

  /** Caller, once the call is accepted: send `stream` and ask for the other side's. */
  async startMedia(stream: MediaStream) {
    this.attachStream(stream);
    await this.renegotiate();
  }

  /** Callee, when accepting: send `stream` in the answer to the caller's media offer. */
  answerMedia(stream: MediaStream) {
    this.pendingStream = stream;
  }

  /** Stop sending media. `renegotiate` on one side only, so both don't offer at once. */
  async stopMedia(renegotiate: boolean) {
    this.pendingStream = null;
    for (const t of this.pc.getTransceivers()) {
      if (t.sender.track) {
        await t.sender.replaceTrack(null);
        if (t.currentDirection !== 'stopped') t.direction = 'recvonly';
      }
    }
    this.remote.getTracks().forEach((track) => this.remote.removeTrack(track));
    this.remote = new MediaStream();
    if (renegotiate && this.opened) await this.renegotiate();
  }

  /** Send `track` in place of the current video track, without renegotiating. */
  async replaceVideoTrack(track: MediaStreamTrack | null) {
    const transceiver = this.pc
      .getTransceivers()
      .find((t) => t.receiver.track.kind === 'video' && t.direction === 'sendrecv');
    await transceiver?.sender.replaceTrack(track);
  }

  // ── Data ───────────────────────────────────────────────────────────────────

  get open() {
    return this.opened && !this.closed && this.channel?.readyState === 'open';
  }

  send(message: Message) {
    if (this.channel?.readyState === 'open') this.channel.send(JSON.stringify(message));
  }

  /** Send binary data, waiting while the channel's buffer is full. */
  async sendBinary(data: ArrayBuffer) {
    const channel = this.channel;
    if (!channel || channel.readyState !== 'open')
      throw new Error('The other device disconnected.');
    if (channel.bufferedAmount > BUFFER_HIGH) {
      await new Promise<void>((resolve, reject) => {
        const cleanup = () => {
          channel.removeEventListener('bufferedamountlow', onLow);
          channel.removeEventListener('close', onClose);
        };
        const onLow = () => {
          cleanup();
          resolve();
        };
        const onClose = () => {
          cleanup();
          reject(new Error('The other device disconnected.'));
        };
        channel.addEventListener('bufferedamountlow', onLow);
        channel.addEventListener('close', onClose);
      });
    }
    channel.send(data);
  }

  /**
   * Four emojis made from both sides' encryption keys. They match on both
   * devices only if nothing sits between them.
   */
  async safetyEmojis(): Promise<string[]> {
    const keys = [
      fingerprint(this.pc.localDescription?.sdp),
      fingerprint(this.pc.remoteDescription?.sdp)
    ];
    if (keys.some((k) => !k) || !crypto.subtle) return [];
    const digest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(keys.sort().join('|'))
    );
    return [...new Uint8Array(digest).slice(0, 4)].map((byte) => EMOJIS[byte % EMOJIS.length]);
  }

  /** Round-trip time in ms, for the call quality badge. */
  async roundTripMs(): Promise<number | null> {
    const stats = await this.pc.getStats();
    let rtt: number | null = null;
    stats.forEach((report) => {
      if (
        report.type === 'candidate-pair' &&
        report.nominated &&
        report.currentRoundTripTime !== undefined
      ) {
        rtt = Math.round(report.currentRoundTripTime * 1000);
      }
    });
    return rtt;
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.channel?.close();
    this.pc.close();
    this.handlers.onClose();
  }
}
