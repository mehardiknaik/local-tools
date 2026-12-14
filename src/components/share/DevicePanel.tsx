import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  Badge,
  Button,
  Card,
  CopyField,
  Dialog,
  Field,
  Icon,
  Input,
  Notice,
  Switch,
  Tabs,
  Waiting,
  cx,
  type IconName
} from '@/components/ui';
import { MAX_NAME_LENGTH, type DeviceKind, type Profile } from '@/lib/share/device';
import type { PairingEnd, Peer } from '@/lib/share/session';
import type { PairTab, ShareSessionState } from './useShareSession';
import style from './DevicePanel.module.scss';

const DEVICE_ICONS: Record<DeviceKind, IconName> = {
  phone: 'mobile',
  tablet: 'tablet',
  computer: 'desktop'
};

export const DeviceIcon = ({ kind, className }: { kind: DeviceKind; className?: string }) => (
  <span className={cx(style.deviceIcon, className)}>
    <Icon name={DEVICE_ICONS[kind]} size={22} />
  </span>
);

/** Icon, name and "Paired" badge of a device, for inside a tool's device tile. */
export const DeviceSummary = ({ peer }: { peer: Peer }) => (
  <>
    <DeviceIcon kind={peer.kind} />
    <span className={style.deviceName}>{peer.name}</span>
    {peer.via === 'pairing' && (
      <Badge tone="primary">
        <Icon name="link" size={12} /> Paired
      </Badge>
    )}
  </>
);

/** Class names for a tool's device tile: a plain box, or a whole-tile button. */
export const deviceClass = (button = false) => cx(style.device, button && style.deviceButton);
export const deviceActionsClass = style.deviceActions;

/** This device, its visibility, connection notices, the device list and pairing. Same on every Share tool. */
const DevicePanel = ({
  share,
  hint,
  renderDevice,
  visibilityLocked = false
}: {
  share: ShareSessionState;
  /** How to use the device list on this tool. */
  hint: ReactNode;
  renderDevice: (peer: Peer) => ReactNode;
  /** Hiding would cut off something in progress, e.g. a call. */
  visibilityLocked?: boolean;
}) => {
  const { me, status, peers, visible } = share;
  const ready = status.state !== 'starting' && status.state !== 'error';

  return (
    <Card aria-label="Devices">
      <div className={style.identity}>
        <Identity profile={me} onRename={share.rename} />
        <Switch
          label="Visible to others"
          checked={visible}
          disabled={visibilityLocked || !ready}
          onChange={(e) => share.setVisible(e.target.checked)}
        />
      </div>

      {status.state !== 'no-nearby' && <p className={style.hint}>{hint}</p>}

      {status.state === 'starting' && <Waiting>Connecting…</Waiting>}
      {status.state === 'error' && <Notice tone="error">{status.message}</Notice>}
      {status.state === 'no-nearby' && status.reason === 'hidden' && (
        <Notice>
          Hidden. Devices on this network can&apos;t find this one. Pairing with a code still works.
        </Notice>
      )}
      {status.state === 'no-nearby' && status.reason === 'no-ip' && (
        <Notice tone="warning">
          Couldn&apos;t look for devices on this network (it may block the check for its public
          address). Pair with a code instead.
        </Notice>
      )}
      {status.state === 'ready' && peers.length === 0 && (
        <Waiting>
          Looking for nearby devices… Open this page on another device on the same Wi-Fi.
        </Waiting>
      )}

      {peers.length > 0 && (
        <ul aria-label="Devices" className={style.devices}>
          {peers.map((peer) => (
            <li key={peer.id}>{renderDevice(peer)}</li>
          ))}
        </ul>
      )}

      {ready && (
        <div className={style.pairRow}>
          <Button variant="secondary" size="sm" onClick={share.pairing.start}>
            <Icon name="link" size={16} /> Pair a device
          </Button>
          <span>
            Not on the same network? Pair with a code or link. It works on most home networks; some
            mobile and office networks block direct connections.
          </span>
        </div>
      )}

      <PairDialog share={share} />
    </Card>
  );
};

export default DevicePanel;

function Identity({ profile, onRename }: { profile: Profile | null; onRename: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (draft) onRename(draft);
    setDraft(null);
  };

  return (
    <div className={style.me}>
      <DeviceIcon kind={profile?.kind ?? 'computer'} />
      {draft === null ? (
        <>
          <p className={style.meText}>
            You appear as <strong>{profile?.name}</strong>
          </p>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Rename this device"
            onClick={() => setDraft(profile?.name || "")}>
            <Icon name="pencil" size={16} />
          </Button>
        </>
      ) : (
        <form className={style.rename} onSubmit={submit}>
          <Input
            autoFocus
            aria-label="Device name"
            value={draft}
            maxLength={MAX_NAME_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setDraft(null)}
          />
          <Button type="submit" size="sm" disabled={!draft.trim()}>
            Save
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDraft(null)}>
            Cancel
          </Button>
        </form>
      )}
    </div>
  );
}

const END_MESSAGES: Record<PairingEnd, string> = {
  expired: 'That code expired before another device used it. Make a new one to try again.',
  'not-found':
    'No device showing that code was found. Check the code, and that the other device still shows it.'
};

function PairDialog({ share }: { share: ShareSessionState }) {
  const { pairing } = share;
  const { state } = pairing;

  if (state.step === 'paired') {
    return (
      <Dialog
        open={pairing.open}
        onClose={pairing.close}
        title={
          <>
            <Icon name="shield" size={22} /> Paired with {state.peer.name}
          </>
        }
        description={`Check that ${state.peer.name} shows the same emojis. If they're different, someone may be in the middle: choose "They don't match".`}
        footer={
          <>
            <Button variant="secondary" onClick={pairing.reject}>
              They don&apos;t match
            </Button>
            <Button onClick={pairing.close}>They match</Button>
          </>
        }>
        <p className={style.emojis} aria-label="Safety emojis">
          {state.peer.emojis.join('')}
        </p>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={pairing.open}
      onClose={pairing.close}
      title="Pair a device"
      description="For a device on a different network. Show a code here and enter it there, or open the link on it."
      footer={
        <Button variant="secondary" onClick={pairing.close}>
          Close
        </Button>
      }>
      <Tabs<PairTab>
        label="Pair a device"
        value={pairing.tab}
        onChange={pairing.changeTab}
        items={[
          { value: 'show', label: 'Show a code', content: <ShowCode share={share} /> },
          { value: 'enter', label: 'Enter a code', content: <EnterCode share={share} /> }
        ]}
      />
    </Dialog>
  );
}

function Countdown({ until }: { until: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = Math.max(0, until - now);
  const mins = Math.floor(left / 60_000);
  const secs = String(Math.floor((left % 60_000) / 1000)).padStart(2, '0');
  return (
    <span>
      Expires in {mins}:{secs}
    </span>
  );
}

function ShowCode({ share }: { share: ShareSessionState }) {
  const { state } = share.pairing;
  if (state.step === 'ended' && state.reason === 'expired') {
    return (
      <div className={style.stack}>
        <Notice tone="warning">{END_MESSAGES.expired}</Notice>
        <Button onClick={() => share.pairing.changeTab('show')}>Make a new code</Button>
      </div>
    );
  }
  if (state.step !== 'showing') return <Waiting>Making a code…</Waiting>;
  return (
    <div className={style.stack}>
      <div className={style.center}>
        Type this code on the other device
        <p className={style.code} aria-label="Pairing code">
          {state.code}
        </p>
        <Countdown until={state.expiresAt} />
      </div>
      <Field label="Or open this link on it">
        <CopyField label="Pairing link" value={state.link} />
      </Field>
      <Waiting>Waiting for the other device…</Waiting>
    </div>
  );
}

function EnterCode({ share }: { share: ShareSessionState }) {
  const { state } = share.pairing;
  const [draft, setDraft] = useState('');
  const [invalid, setInvalid] = useState(false);
  const joining = state.step === 'joining';

  return (
    <form
      className={style.stack}
      onSubmit={(e) => {
        e.preventDefault();
        setInvalid(!share.pairing.enterCode(draft));
      }}>
      <Field label="Code from the other device" htmlFor="pairing-code">
        <div className={style.row}>
          <Input
            id="pairing-code"
            mono
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setInvalid(false);
            }}
            placeholder="tiger-maple-42"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            disabled={joining}
            aria-invalid={invalid || undefined}
          />
          <Button type="submit" disabled={joining || !draft.trim()}>
            Pair
          </Button>
        </div>
      </Field>
      {invalid && (
        <Notice tone="error">
          That doesn&apos;t look like a pairing code. It&apos;s two words and a number, like
          tiger-maple-42.
        </Notice>
      )}
      {joining && <Waiting>Looking for the device showing that code…</Waiting>}
      {state.step === 'ended' && state.reason === 'not-found' && (
        <Notice tone="warning">{END_MESSAGES['not-found']}</Notice>
      )}
    </form>
  );
}
