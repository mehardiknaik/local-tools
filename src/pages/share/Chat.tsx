import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Badge, Button, Card, Icon, Notice, Progress, cx } from '@/components/ui';
import DevicePanel, {
  DeviceIcon,
  DeviceSummary,
  deviceClass
} from '@/components/share/DevicePanel';
import ToolLayout from '@/components/layout/ToolLayout';
import PrivacyNote from '@/components/share/PrivacyNote';
import {
  useFileTransfer,
  type FileTransfer,
  type Item,
  type Transfer
} from '@/components/share/useFileTransfer';
import { useShareSession, type ToolHandlers } from '@/components/share/useShareSession';
import { getTool } from '@/data/data';
import { formatBytes, MAX_TEXT_LENGTH, plural } from '@/lib/share/protocol';
import type { Peer } from '@/lib/share/session';
import style from './Chat.module.scss';

const tool = getTool('chat');

const timeOf = (at: number) =>
  new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const Chat = () => {
  const relay = useRef<ToolHandlers>({});
  const share = useShareSession('chat', {
    onMessage: (id, m) => relay.current.onMessage?.(id, m),
    onBinary: (id, d) => relay.current.onBinary?.(id, d),
    onPeerLeft: (id) => relay.current.onPeerLeft?.(id)
  });
  const transfer = useFileTransfer(share);
  useEffect(() => {
    relay.current = transfer.handlers;
  });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** When each conversation was last open, for unread counts. */
  const [seenAt, setSeenAt] = useState<Record<string, number>>({});

  const items: Item[] = [...transfer.transfers, ...transfer.notes].sort((a, b) => a.at - b.at);
  const unread = (peerId: string) =>
    peerId === selectedId
      ? 0
      : items.filter(
          (i) => i.peerId === peerId && i.direction === 'in' && i.at > (seenAt[peerId] ?? 0)
        ).length;

  const select = (peerId: string) => {
    if (selectedId) setSeenAt((s) => ({ ...s, [selectedId]: Date.now() }));
    setSelectedId(peerId);
  };

  const peer = share.peers.find((p) => p.id === selectedId) ?? null;
  const thread = items.filter((i) => i.peerId === selectedId);
  const pastName = thread[0]?.peerName;

  return (
    <ToolLayout tool={tool} footer={<PrivacyNote />}>
      <DevicePanel
        share={share}
        hint="Devices on the same network show up here. Choose one to chat with it."
        renderDevice={(p) => {
          const count = unread(p.id);
          return (
            <button
              type="button"
              className={cx(deviceClass(true), p.id === selectedId && style.selected)}
              aria-pressed={p.id === selectedId}
              onClick={() => select(p.id)}>
              <DeviceSummary peer={p} />
              {count > 0 && <Badge tone="warning">{plural(count, 'new message')}</Badge>}
            </button>
          );
        }}
      />

      {selectedId && (peer || thread.length > 0) && (
        <ChatWindow
          key={selectedId}
          peer={peer}
          pastName={pastName}
          thread={thread}
          transfer={transfer}
          onSendText={(text) => transfer.sendText(selectedId, text)}
          onSendFiles={(files) => void transfer.sendFiles(selectedId, files)}
        />
      )}
    </ToolLayout>
  );
};

export default Chat;

function ChatWindow({
  peer,
  pastName,
  thread,
  transfer,
  onSendText,
  onSendFiles
}: {
  /** Null once the device has left; the history stays. */
  peer: Peer | null;
  pastName?: string;
  thread: Item[];
  transfer: FileTransfer;
  onSendText: (text: string) => boolean;
  onSendFiles: (files: File[]) => void;
}) {
  const [text, setText] = useState('');
  const [dragging, setDragging] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const name = peer?.name ?? pastName ?? 'The other device';
  const online = peer !== null;

  // Keep the newest message in view.
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' });
  }, [thread.length]);

  const send = () => {
    if (onSendText(text)) setText('');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  return (
    <Card
      aria-label={`Chat with ${name}`}
      className={cx(style.window, dragging && style.dragging)}
      onDragOver={(e) => {
        if (!online) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (online && e.dataTransfer.files.length) onSendFiles([...e.dataTransfer.files]);
      }}>
      <header className={style.header}>
        {peer && <DeviceIcon kind={peer.kind} />}
        <div className={style.headerText}>
          <h2>{name}</h2>
          {online ? (
            <span className={style.online}>
              <Icon name="lock" size={12} /> Connected, end-to-end encrypted
              {peer.emojis.length > 0 && (
                <span title="Both devices should show the same emojis" aria-label="Safety emojis">
                  {' '}
                  · {peer.emojis.join('')}
                </span>
              )}
            </span>
          ) : (
            <span className={style.offline}>Not connected</span>
          )}
        </div>
      </header>

      <div ref={list} className={style.messages} role="log" aria-live="polite">
        {thread.length === 0 && (
          <p className={style.empty}>
            No messages yet. Say hi, or drop files here to send them to {name}.
          </p>
        )}
        {thread.map((item) => (
          <div
            key={item.id}
            className={cx(style.message, item.direction === 'out' ? style.out : style.in)}>
            {item.kind === 'text' ? (
              <div className={style.bubble}>
                <p className={style.text}>{item.text}</p>
                <time className={style.time} dateTime={new Date(item.at).toISOString()}>
                  {timeOf(item.at)}
                </time>
              </div>
            ) : (
              <FileBubble transfer={item} chat={transfer} />
            )}
          </div>
        ))}
      </div>

      {!online && (
        <Notice tone="warning">
          {name} left. This conversation stays on this page until you close it.
        </Notice>
      )}

      <form
        className={style.composer}
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}>
        <Button
          variant="secondary"
          size="icon"
          aria-label="Send files"
          disabled={!online}
          onClick={() => fileInput.current?.click()}>
          <Icon name="plus" size={18} />
        </Button>
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          tabIndex={-1}
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = '';
            if (files.length) onSendFiles(files);
          }}
        />
        <textarea
          className={style.input}
          aria-label={`Message to ${name}`}
          rows={1}
          maxLength={MAX_TEXT_LENGTH}
          placeholder={online ? 'Message' : `${name} is not connected`}
          value={text}
          disabled={!online}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Send message"
          disabled={!online || !text.trim()}>
          <Icon name="send" size={18} />
        </Button>
      </form>
    </Card>
  );
}

function FileBubble({ transfer: t, chat }: { transfer: Transfer; chat: FileTransfer }) {
  const running = t.status === 'active' || t.status === 'waiting';
  const images = t.received.filter((f) => f.type.startsWith('image/'));

  return (
    <div className={cx(style.bubble, style.fileBubble)}>
      {images.length > 0 && (
        <div className={style.images}>
          {images.map((img) => (
            <a key={img.url} href={img.url} download={img.name} title={`Save ${img.name}`}>
              <img src={img.url} alt={img.name} />
            </a>
          ))}
        </div>
      )}

      <ul className={style.files}>
        {t.files.map((file, i) => {
          const done = t.received.find((r) => r.name === file.name && r.size === file.size);
          return (
            <li key={`${file.name}-${i}`}>
              <Icon name="file" size={18} />
              <span className={style.fileName} title={file.name}>
                {file.name}
              </span>
              <span className={style.size}>{formatBytes(file.size)}</span>
              {t.direction === 'in' && done && (
                <a href={done.url} download={done.name} aria-label={`Save ${file.name}`}>
                  <Icon name="download" size={18} />
                </a>
              )}
            </li>
          );
        })}
      </ul>

      {t.status === 'active' && (
        <Progress small value={t.total ? t.bytes / t.total : 1} label="Transfer progress" />
      )}
      {t.status === 'waiting' && <span className={style.meta}>Waiting for them to accept…</span>}
      {t.status === 'offered' && (
        <div className={style.offer}>
          <span className={style.meta}>
            Wants to send {plural(t.files.length, 'file')} ({formatBytes(t.total)})
          </span>
          <div className={style.offerActions}>
            <Button size="sm" variant="secondary" onClick={() => chat.answer(t, false)}>
              Decline
            </Button>
            <Button size="sm" onClick={() => chat.answer(t, true)}>
              <Icon name="check" size={14} /> Accept
            </Button>
          </div>
        </div>
      )}
      {t.message && t.status !== 'done' && <span className={style.meta}>{t.message}</span>}

      <div className={style.fileFooter}>
        {running && (
          <button type="button" className={style.link} onClick={() => chat.cancel(t)}>
            Cancel
          </button>
        )}
        {t.status === 'done' && <Icon name="check" size={14} aria-label="Done" />}
        <time className={style.time} dateTime={new Date(t.at).toISOString()}>
          {timeOf(t.at)}
        </time>
      </div>
    </div>
  );
}
