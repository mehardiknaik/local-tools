import { useId, useState, type FormEvent } from 'react';
import {
  Button,
  Card,
  CardHeader,
  Dialog,
  Field,
  Icon,
  Input,
  Notice,
  Textarea,
  useCopy
} from '@/components/ui';
import ToolLayout from '@/components/layout/ToolLayout';
import { getTool } from '@/data/data';
import {
  COUNTRIES,
  addRecent,
  chatLink,
  formatNumber,
  setCountry,
  setRecent,
  timeAgo,
  toInternational,
  useCountry,
  useRecent
} from '@/lib/whatsapp';
import style from './WhatsApp.module.scss';

const tool = getTool('whatsapp');

function openChat(number: string, message: string) {
  const url = chatLink(number, message);
  // A new tab keeps this page open; if a popup blocker refuses it, go there directly.
  if (!window.open(url, '_blank', 'noopener')) window.location.href = url;
}

const WhatsApp = () => {
  const id = useId();
  const country = useCountry();
  const recent = useRecent();
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [touched, setTouched] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const { copied, copy } = useCopy();

  const number = toInternational(country, phone);
  const invalid = touched && phone.trim() !== '' && !number;

  const send = (target: string, text: string) => {
    setRecent(addRecent(recent, { number: target, message: text.trim(), at: Date.now() }));
    openChat(target, text);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (number) send(number, message);
  };

  return (
    <ToolLayout
      tool={tool}
      footer="Opens WhatsApp through its official wa.me link. Recent chats are kept only in this browser.">
      <Card>
        <CardHeader
          icon={<Icon name="whatsapp" size={22} />}
          title="New chat"
          description="Message any number without saving it to your contacts."
        />
        <form className={style.form} onSubmit={onSubmit} noValidate>
          <div className={style.phone}>
            <Field label="Country code" htmlFor={`${id}-country`}>
              <select
                id={`${id}-country`}
                className={style.select}
                value={country}
                onChange={(e) => setCountry(e.target.value)}>
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} (+{c.code})
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Phone number"
              htmlFor={`${id}-phone`}
              hint="Or paste a full number starting with +, e.g. +44 7700 900123">
              <Input
                id={`${id}-phone`}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="98765 43210"
                value={phone}
                aria-invalid={invalid}
                onChange={(e) => setPhone(e.target.value)}
                onBlur={() => setTouched(true)}
              />
            </Field>
          </div>
          {invalid && (
            <Notice tone="error">
              That doesn&apos;t look like a phone number. Check the digits and the country code.
            </Notice>
          )}
          <Field label="Message (optional)" htmlFor={`${id}-message`}>
            <Textarea
              id={`${id}-message`}
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Hi! Got your number from…"
            />
          </Field>
          <div className={style.actions}>
            <Button type="submit" disabled={!phone.trim()}>
              <Icon name="send" size={16} /> Open chat
            </Button>
            <Button
              variant="secondary"
              disabled={!number}
              onClick={() => number && void copy(chatLink(number, message))}>
              <Icon name={copied ? 'check' : 'link'} size={16} />
              {copied ? 'Copied' : 'Copy link'}
            </Button>
          </div>
        </form>
      </Card>

      {recent.length > 0 && (
        <Card>
          <CardHeader
            icon={<Icon name="history" size={22} />}
            title="Recent"
            description="Numbers you messaged from this browser."
            action={
              <Button variant="ghost" size="sm" onClick={() => setConfirmClear(true)}>
                <Icon name="trash" size={14} /> Clear all
              </Button>
            }
          />
          <ul className={style.list}>
            {recent.map((chat) => (
              <li key={`${chat.number}-${chat.at}`} className={style.item}>
                <div className={style.itemText}>
                  <span className={style.number}>{formatNumber(chat.number)}</span>
                  <span className={style.meta} title={chat.message || undefined}>
                    {timeAgo(chat.at)}
                    {chat.message && ` · ${chat.message}`}
                  </span>
                </div>
                <div className={style.itemActions}>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Edit message to ${formatNumber(chat.number)}`}
                    onClick={() => {
                      setPhone(`+${chat.number}`);
                      setMessage(chat.message);
                      setTouched(false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}>
                    <Icon name="pencil" size={16} />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Delete ${formatNumber(chat.number)}`}
                    onClick={() => setRecent(recent.filter((c) => c !== chat))}>
                    <Icon name="trash" size={16} />
                  </Button>
                  <Button
                    size="icon"
                    aria-label={`Open chat with ${formatNumber(chat.number)}`}
                    onClick={() => send(chat.number, chat.message)}>
                    <Icon name="send" size={16} />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Dialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear all recent chats?"
        description="This removes every number from the list in this browser. It can't be undone."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmClear(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setRecent([]);
                setConfirmClear(false);
              }}>
              Clear all
            </Button>
          </>
        }
      />
    </ToolLayout>
  );
};

export default WhatsApp;
