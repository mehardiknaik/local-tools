import { useEffect, useRef, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Dialog,
  Icon,
  Progress,
  Textarea,
  useCopy
} from '@/components/ui';
import DevicePanel, {
  DeviceSummary,
  deviceActionsClass,
  deviceClass
} from '@/components/share/DevicePanel';
import ToolLayout from '@/components/layout/ToolLayout';
import PrivacyNote from '@/components/share/PrivacyNote';
import { useFileTransfer, type Note, type Transfer } from '@/components/share/useFileTransfer';
import { useShareSession, type ToolHandlers } from '@/components/share/useShareSession';
import { getTool } from '@/data/data';
import { formatBytes, MAX_TEXT_LENGTH, plural, type FileMeta } from '@/lib/share/protocol';
import type { Peer } from '@/lib/share/session';
import style from './Send.module.scss';

const tool = getTool('send');

const Send = () => {
  // The transfer hook needs the session, and the session calls into it: relay through a ref.
  const relay = useRef<ToolHandlers>({});
  const share = useShareSession('send', {
    onMessage: (id, m) => relay.current.onMessage?.(id, m),
    onBinary: (id, d) => relay.current.onBinary?.(id, d),
    onPeerLeft: (id) => relay.current.onPeerLeft?.(id)
  });
  const transfer = useFileTransfer(share);
  useEffect(() => {
    relay.current = transfer.handlers;
  });

  const fileInput = useRef<HTMLInputElement>(null);
  /** Device the file picker is open for. */
  const filesFor = useRef<Peer | null>(null);
  const [textFor, setTextFor] = useState<Peer | null>(null);
  const [text, setText] = useState('');

  const offer = transfer.transfers.find((t) => t.status === 'offered') ?? null;
  const busy = transfer.transfers.some((t) => t.status === 'active' || t.status === 'waiting');
  const items = [
    ...transfer.transfers.filter((t) => t.status !== 'offered'),
    ...transfer.notes
  ].sort((a, b) => b.at - a.at);

  const pickFiles = (peer: Peer) => {
    filesFor.current = peer;
    fileInput.current?.click();
  };

  return (
    <ToolLayout tool={tool} footer={<PrivacyNote />}>
      <DevicePanel
        share={share}
        visibilityLocked={busy}
        hint="Devices on the same network show up here. Choose one to send it files or text."
        renderDevice={(peer) => (
          <div className={deviceClass()}>
            <DeviceSummary peer={peer} />
            <div className={deviceActionsClass}>
              <Button
                size="sm"
                onClick={() => pickFiles(peer)}
                aria-label={`Send files to ${peer.name}`}>
                <Icon name="file" size={14} /> Files
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setTextFor(peer)}
                aria-label={`Send text to ${peer.name}`}>
                <Icon name="text" size={14} /> Text
              </Button>
            </div>
          </div>
        )}
      />

      <input
        ref={fileInput}
        type="file"
        multiple
        hidden
        aria-hidden="true"
        tabIndex={-1}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          const peer = filesFor.current;
          if (peer && files.length) void transfer.sendFiles(peer.id, files);
        }}
      />

      {items.length > 0 && (
        <div className={style.list} aria-live="polite">
          {items.map((item) =>
            item.kind === 'text' ? (
              <NoteCard key={item.id} note={item} onClear={() => transfer.clearNote(item.id)} />
            ) : (
              <TransferCard
                key={item.id}
                transfer={item}
                onCancel={() => transfer.cancel(item)}
                onClear={() => transfer.clearTransfer(item.id)}
              />
            )
          )}
        </div>
      )}

      <Dialog
        open={textFor !== null}
        onClose={() => setTextFor(null)}
        title={
          <>
            <Icon name="text" size={22} /> Text to {textFor?.name}
          </>
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setTextFor(null)}>
              Cancel
            </Button>
            <Button
              disabled={!text.trim()}
              onClick={() => {
                if (textFor && transfer.sendText(textFor.id, text)) {
                  setText('');
                  setTextFor(null);
                }
              }}>
              <Icon name="send" size={16} /> Send
            </Button>
          </>
        }>
        <Textarea
          aria-label="Text to send"
          rows={5}
          maxLength={MAX_TEXT_LENGTH}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="A link, a note, a password…"
        />
      </Dialog>

      <Dialog
        open={offer !== null}
        onClose={() => offer && transfer.answer(offer, false)}
        title={
          <>
            <Icon name="download" size={22} /> {offer?.peerName} wants to send you{' '}
            {plural(offer?.files.length ?? 0, 'file')}
          </>
        }
        description="Files are kept in this page's memory until you save them."
        footer={
          <>
            <Button variant="secondary" onClick={() => offer && transfer.answer(offer, false)}>
              Decline
            </Button>
            <Button onClick={() => offer && transfer.answer(offer, true)}>
              <Icon name="check" size={16} /> Accept
            </Button>
          </>
        }>
        {offer && <FileList files={offer.files} />}
      </Dialog>
    </ToolLayout>
  );
};

export default Send;

export function FileList({ files }: { files: FileMeta[] }) {
  const total = files.reduce((sum, f) => sum + f.size, 0);
  return (
    <>
      <ul className={style.files}>
        {files.map((file, i) => (
          <li key={`${file.name}-${i}`} className={style.file}>
            <Icon name="file" size={16} />
            <span className={style.fileName} title={file.name}>
              {file.name}
            </span>
            <span className={style.size}>{formatBytes(file.size)}</span>
          </li>
        ))}
      </ul>
      {files.length > 1 && <p className={style.muted}>{formatBytes(total)} total</p>}
    </>
  );
}

const STATUS_BADGE: Record<
  Transfer['status'],
  { label: string; tone: 'neutral' | 'primary' | 'success' | 'warning' }
> = {
  offered: { label: 'Waiting', tone: 'neutral' },
  waiting: { label: 'Waiting', tone: 'neutral' },
  active: { label: 'In progress', tone: 'primary' },
  done: { label: 'Done', tone: 'success' },
  declined: { label: 'Declined', tone: 'warning' },
  cancelled: { label: 'Cancelled', tone: 'warning' },
  error: { label: 'Failed', tone: 'warning' }
};

function TransferCard({
  transfer: t,
  onCancel,
  onClear
}: {
  transfer: Transfer;
  onCancel: () => void;
  onClear: () => void;
}) {
  const badge = STATUS_BADGE[t.status];
  const running = t.status === 'active' || t.status === 'waiting';
  const title = `${t.direction === 'out' ? 'To' : 'From'} ${t.peerName}`;

  return (
    <Card aria-label={title}>
      <CardHeader
        icon={<Icon name={t.direction === 'out' ? 'upload' : 'download'} size={22} />}
        title={title}
        description={`${plural(t.files.length, 'file')} · ${formatBytes(t.total)}`}
        action={<Badge tone={badge.tone}>{badge.label}</Badge>}
      />

      {t.status === 'waiting' && (
        <p className={style.status}>Waiting for {t.peerName} to accept…</p>
      )}
      {t.status === 'active' && (
        <>
          <Progress value={t.total ? t.bytes / t.total : 1} label={`${title} progress`} />
          <div className={style.row}>
            <span className={style.muted}>
              {formatBytes(t.bytes)} of {formatBytes(t.total)}
            </span>
            <span className={style.muted}>Keep this page open until it finishes.</span>
          </div>
        </>
      )}
      {t.message && (
        <p
          className={
            t.status === 'done'
              ? style.statusDone
              : t.status === 'error'
                ? style.statusError
                : style.status
          }>
          {t.message}
        </p>
      )}

      {t.direction === 'in' && t.received.length > 0 && (
        <ul className={style.files}>
          {t.received.map((file) => (
            <li key={file.url} className={style.file}>
              <Icon name="file" size={16} />
              <span className={style.fileName} title={file.name}>
                {file.name}
              </span>
              <span className={style.size}>{formatBytes(file.size)}</span>
              <a
                href={file.url}
                download={file.name}
                className={style.muted}
                aria-label={`Save ${file.name}`}>
                <Icon name="download" size={18} />
              </a>
            </li>
          ))}
        </ul>
      )}

      <div className={style.actions}>
        {running ? (
          <Button variant="secondary" size="sm" onClick={onCancel}>
            <Icon name="close" size={14} /> Cancel
          </Button>
        ) : (
          <Button variant="ghost" size="sm" onClick={onClear}>
            <Icon name="trash" size={14} /> Clear
          </Button>
        )}
      </div>
    </Card>
  );
}

function NoteCard({ note, onClear }: { note: Note; onClear: () => void }) {
  const { copied, copy } = useCopy();
  const title = `Text ${note.direction === 'out' ? 'to' : 'from'} ${note.peerName}`;
  return (
    <Card aria-label={title}>
      <CardHeader
        icon={<Icon name="text" size={22} />}
        title={title}
        action={<Badge tone="success">{note.direction === 'out' ? 'Sent' : 'Received'}</Badge>}
      />
      <p className={style.noteText}>{note.text}</p>
      <div className={style.actions}>
        <Button variant="secondary" size="sm" onClick={() => void copy(note.text)}>
          <Icon name={copied ? 'check' : 'copy'} size={14} /> {copied ? 'Copied' : 'Copy'}
        </Button>
        <Button variant="ghost" size="sm" onClick={onClear}>
          <Icon name="trash" size={14} /> Clear
        </Button>
      </div>
    </Card>
  );
}
