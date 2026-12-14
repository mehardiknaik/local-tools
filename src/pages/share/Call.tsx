import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Card, Dialog, Icon, Notice, Spinner, cx } from '@/components/ui';
import DevicePanel, { DeviceSummary, deviceClass } from '@/components/share/DevicePanel';
import ToolLayout from '@/components/layout/ToolLayout';
import PrivacyNote from '@/components/share/PrivacyNote';
import { useShareSession } from '@/components/share/useShareSession';
import { getTool } from '@/data/data';
import { newId, type CallState } from '@/lib/share/protocol';
import type { Peer } from '@/lib/share/session';
import style from './Call.module.scss';

const tool = getTool('call');

const IDLE: CallState = { muted: false, cameraOff: false, sharing: false };
const RTT_INTERVAL_MS = 3000;
/** Stop ringing if nobody answers. */
const RING_TIMEOUT_MS = 45_000;

type Phase =
  | { phase: 'idle' }
  | { phase: 'calling'; callId: string; peerId: string; peerName: string }
  | { phase: 'ringing'; callId: string; peerId: string; peerName: string }
  | { phase: 'in-call'; callId: string; peerId: string; peerName: string };

function mediaError(e: unknown): string {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError')
    return 'Camera and microphone access was blocked. Allow it in the browser and try again.';
  if (name === 'NotFoundError') return 'No camera or microphone was found on this device.';
  if (name === 'NotReadableError') return 'The camera or microphone is in use by another app.';
  if (typeof navigator !== 'undefined' && !navigator.mediaDevices) {
    return 'Calls need a secure page (https or localhost) and a browser with camera support.';
  }
  return "Couldn't start the camera and microphone.";
}

/** Camera and microphone, or the microphone alone if there's no camera. */
async function openMedia(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: true
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'NotFoundError') {
      return navigator.mediaDevices.getUserMedia({ audio: true });
    }
    throw e;
  }
}

const Call = () => {
  const [phase, setPhase] = useState<Phase>({ phase: 'idle' });
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [remote, setRemote] = useState<MediaStream | null>(null);
  const [mine, setMine] = useState<CallState>(IDLE);
  const [theirs, setTheirs] = useState<CallState>(IDLE);
  const [ended, setEnded] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rtt, setRtt] = useState<number | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const screenRef = useRef<MediaStreamTrack | null>(null);
  const [screen, setScreen] = useState<MediaStream | null>(null);

  const stopMedia = useCallback(() => {
    localRef.current?.getTracks().forEach((t) => t.stop());
    screenRef.current?.stop();
    localRef.current = null;
    screenRef.current = null;
    setScreen(null);
    setLocal(null);
    setRemote(null);
    setMine(IDLE);
    setTheirs(IDLE);
    setRtt(null);
  }, []);

  /** Turn on the camera and microphone; null (with a message) if they can't be used. */
  const getStream = async () => {
    setError(null);
    setEnded(null);
    if (localRef.current) return localRef.current;
    try {
      const stream = await openMedia();
      localRef.current = stream;
      setLocal(stream);
      return stream;
    } catch (e) {
      setError(mediaError(e));
      return null;
    }
  };

  const finish = (message: string) => {
    stopMedia();
    setPhase({ phase: 'idle' });
    setEnded(message);
  };

  const share = useShareSession('call', {
    onStream: (peerId, stream) => {
      if (phase.phase !== 'idle' && phase.peerId === peerId) setRemote(stream);
    },
    onMessage: (peerId, m) => {
      const link = share.sessionRef.current?.link(peerId);
      const current = phase.phase !== 'idle' && phase.peerId === peerId ? phase : null;
      switch (m.type) {
        case 'call-offer':
          if (phase.phase !== 'idle') {
            link?.send({ type: 'call-answer', id: m.id, accept: false });
          } else {
            const name = share.sessionRef.current?.peer(peerId)?.name ?? 'Another device';
            setEnded(null);
            setPhase({ phase: 'ringing', callId: m.id, peerId, peerName: name });
          }
          break;
        case 'call-answer':
          if (current?.phase !== 'calling' || current.callId !== m.id) break;
          if (m.accept && link && localRef.current) {
            void link.startMedia(localRef.current);
            setPhase({ ...current, phase: 'in-call' });
          } else {
            finish(`${current.peerName} declined the call.`);
          }
          break;
        case 'call-end':
          if (!current || current.callId !== m.id) break;
          // The side that hangs up waits; this side renegotiates the media away.
          if (current.phase === 'in-call') void link?.stopMedia(true);
          finish(
            current.phase === 'ringing'
              ? `Missed call from ${current.peerName}.`
              : 'The call ended.'
          );
          break;
        case 'call-state':
          if (current)
            setTheirs({ muted: !!m.muted, cameraOff: !!m.cameraOff, sharing: !!m.sharing });
          break;
      }
    },
    onPeerLeft: (peerId) => {
      if (phase.phase !== 'idle' && phase.peerId === peerId) {
        finish('The connection was lost, so the call ended.');
      }
    }
  });

  const startCall = async (peer: Peer) => {
    if (phase.phase !== 'idle') return;
    const stream = await getStream();
    if (!stream) return;
    const callId = newId();
    setPhase({ phase: 'calling', callId, peerId: peer.id, peerName: peer.name });
    share.sessionRef.current?.send(peer.id, { type: 'call-offer', id: callId });
  };

  const accept = async () => {
    if (phase.phase !== 'ringing') return;
    const link = share.sessionRef.current?.link(phase.peerId);
    const stream = await getStream();
    if (!stream || !link) {
      link?.send({ type: 'call-answer', id: phase.callId, accept: false });
      setPhase({ phase: 'idle' });
      return;
    }
    link.answerMedia(stream);
    link.send({ type: 'call-answer', id: phase.callId, accept: true });
    setPhase({ ...phase, phase: 'in-call' });
  };

  const decline = () => {
    if (phase.phase !== 'ringing') return;
    share.sessionRef.current?.send(phase.peerId, {
      type: 'call-answer',
      id: phase.callId,
      accept: false
    });
    setPhase({ phase: 'idle' });
  };

  const hangUp = () => {
    if (phase.phase === 'idle') return;
    const link = share.sessionRef.current?.link(phase.peerId);
    link?.send({ type: 'call-end', id: phase.callId });
    if (phase.phase === 'in-call') void link?.stopMedia(false);
    finish(phase.phase === 'calling' ? 'Call cancelled.' : 'You left the call.');
  };

  const inCall = phase.phase === 'in-call';
  const busy = phase.phase !== 'idle';
  const peerName = busy ? phase.peerName : 'The other device';
  const callPeer = busy ? share.peers.find((p) => p.id === phase.peerId) : undefined;

  // Stop the camera when leaving the page.
  useEffect(() => stopMedia, [stopMedia]);

  // Nobody answered.
  const callingId = phase.phase === 'calling' ? phase.callId : null;
  const hangUpRef = useRef(hangUp);
  useEffect(() => {
    hangUpRef.current = hangUp;
  });
  useEffect(() => {
    if (!callingId) return;
    const timer = setTimeout(() => hangUpRef.current(), RING_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [callingId]);

  // Tell the other side the current state during a call.
  const callPeerId = inCall ? phase.peerId : null;
  useEffect(() => {
    if (callPeerId) share.sessionRef.current?.send(callPeerId, { type: 'call-state', ...mine });
  }, [callPeerId, mine, share.sessionRef]);

  // Round-trip time for the quality badge.
  useEffect(() => {
    if (!callPeerId) return;
    const timer = setInterval(() => {
      void share.sessionRef.current?.link(callPeerId)?.roundTripMs().then(setRtt);
    }, RTT_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [callPeerId, share.sessionRef]);

  const linkOf = () => (busy ? share.sessionRef.current?.link(phase.peerId) : null);
  const hasVideo = !!local?.getVideoTracks().length;
  const canShareScreen =
    typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia;

  const toggleMute = () => {
    const muted = !mine.muted;
    local?.getAudioTracks().forEach((t) => (t.enabled = !muted));
    setMine((s) => ({ ...s, muted }));
  };

  const toggleCamera = () => {
    const cameraOff = !mine.cameraOff;
    local?.getVideoTracks().forEach((t) => (t.enabled = !cameraOff));
    setMine((s) => ({ ...s, cameraOff }));
  };

  const stopSharing = async () => {
    screenRef.current?.stop();
    screenRef.current = null;
    setScreen(null);
    await linkOf()?.replaceVideoTrack(localRef.current?.getVideoTracks()[0] ?? null);
    setMine((s) => ({ ...s, sharing: false }));
  };

  const toggleSharing = async () => {
    if (mine.sharing) {
      await stopSharing();
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const track = display.getVideoTracks()[0];
      screenRef.current = track;
      setScreen(display);
      // The browser's own "Stop sharing" button.
      track.addEventListener('ended', () => void stopSharing());
      await linkOf()?.replaceVideoTrack(track);
      setMine((s) => ({ ...s, sharing: true }));
    } catch {
      // Picker closed: nothing to do.
    }
  };

  const quality = rtt === null ? null : rtt < 150 ? 'good' : rtt < 400 ? 'fair' : 'poor';
  const showingScreen = mine.sharing ? screen : null;
  const emojis = callPeer?.emojis ?? [];

  return (
    <ToolLayout tool={tool} footer={<PrivacyNote />}>
      {!inCall && phase.phase !== 'calling' && (
        <DevicePanel
          share={share}
          hint="Devices on the same network show up here. Choose one to call it."
          visibilityLocked={busy}
          renderDevice={(peer) => (
            <button
              type="button"
              className={deviceClass(true)}
              aria-label={`Call ${peer.name}`}
              onClick={() => void startCall(peer)}>
              <DeviceSummary peer={peer} />
            </button>
          )}
        />
      )}

      <Dialog
        open={phase.phase === 'ringing'}
        onClose={decline}
        title={
          <>
            <Icon name="phone" size={22} /> {peerName} is calling
          </>
        }
        description="Answering turns on your camera and microphone."
        footer={
          <>
            <Button variant="secondary" onClick={decline}>
              Decline
            </Button>
            <Button onClick={() => void accept()}>
              <Icon name="video" size={16} /> Accept
            </Button>
          </>
        }
      />

      {error && (
        <Notice tone="error" onDismiss={() => setError(null)}>
          {error}
        </Notice>
      )}
      {ended && !inCall && (
        <Notice icon="phoneOff" onDismiss={() => setEnded(null)}>
          {ended}
        </Notice>
      )}

      {(inCall || phase.phase === 'calling') && (
        <Card aria-label={`Call with ${peerName}`}>
          <div className={style.stage}>
            {remote && (
              <Video
                stream={remote}
                label={`Video from ${peerName}`}
                className={cx(style.remote, theirs.cameraOff && !theirs.sharing && style.hidden)}
              />
            )}
            {(!remote || (theirs.cameraOff && !theirs.sharing)) && (
              <div className={style.placeholder}>
                {!remote ? (
                  <>
                    <Spinner size={24} />{' '}
                    {phase.phase === 'calling' ? `Calling ${peerName}…` : 'Connecting…'}
                  </>
                ) : (
                  <>
                    <Icon name="videoOff" size={32} /> {peerName}&apos;s camera is off
                  </>
                )}
              </div>
            )}

            <div className={style.tags}>
              <div className={style.tagGroup}>
                <span className={style.tag}>
                  <Icon name="lock" size={12} /> {peerName}
                  {emojis.length > 0 && (
                    <span
                      aria-label="Safety emojis"
                      title={`Check ${peerName} sees the same emojis`}>
                      {emojis.join('')}
                    </span>
                  )}
                </span>
                {theirs.sharing && (
                  <span className={style.tag}>
                    <Icon name="screen" size={12} /> Sharing their screen
                  </span>
                )}
                {theirs.muted && (
                  <span className={style.tag}>
                    <Icon name="micOff" size={12} /> Muted
                  </span>
                )}
              </div>
              {quality && (
                <span
                  className={style.tag}
                  role="status"
                  aria-label={`Connection ${quality}, ${rtt} ms round trip`}>
                  <span className={style[quality]}>●</span>{' '}
                  {quality[0].toUpperCase() + quality.slice(1)} · {rtt} ms
                </span>
              )}
            </div>

            {local && (
              <div className={style.pip}>
                {showingScreen ? (
                  <Video
                    stream={showingScreen}
                    muted
                    label="Your screen"
                    className={style.contain}
                  />
                ) : (
                  <Video
                    stream={local}
                    muted
                    label="Your camera"
                    className={cx(style.mirror, (mine.cameraOff || !hasVideo) && style.hidden)}
                  />
                )}
                {(mine.cameraOff || !hasVideo) && !mine.sharing && (
                  <Icon name="videoOff" size={20} />
                )}
              </div>
            )}
          </div>

          <div className={style.controls}>
            <Button
              variant={mine.muted ? 'primary' : 'secondary'}
              size="icon-lg"
              aria-label={mine.muted ? 'Unmute microphone' : 'Mute microphone'}
              aria-pressed={mine.muted}
              onClick={toggleMute}>
              <Icon name={mine.muted ? 'micOff' : 'mic'} size={22} />
            </Button>
            <Button
              variant={mine.cameraOff ? 'primary' : 'secondary'}
              size="icon-lg"
              aria-label={mine.cameraOff ? 'Turn camera on' : 'Turn camera off'}
              aria-pressed={mine.cameraOff}
              disabled={!hasVideo || mine.sharing}
              onClick={toggleCamera}>
              <Icon name={mine.cameraOff ? 'videoOff' : 'video'} size={22} />
            </Button>
            {canShareScreen && (
              <Button
                variant="secondary"
                size="icon-lg"
                aria-label={mine.sharing ? 'Stop sharing your screen' : 'Share your screen'}
                aria-pressed={mine.sharing}
                disabled={!hasVideo}
                title={hasVideo ? undefined : 'Screen sharing needs a camera track to replace'}
                onClick={() => void toggleSharing()}>
                <Icon name="screen" size={22} />
              </Button>
            )}
            <Button variant="danger" size="lg" onClick={hangUp}>
              <Icon name="phoneOff" size={20} /> {inCall ? 'Hang up' : 'Cancel'}
            </Button>
          </div>
        </Card>
      )}
    </ToolLayout>
  );
};

export default Call;

function Video({
  stream,
  muted = false,
  label,
  className
}: {
  stream: MediaStream;
  /** Mute your own preview so you never hear yourself. */
  muted?: boolean;
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  return (
    <video ref={ref} autoPlay playsInline muted={muted} aria-label={label} className={className} />
  );
}
