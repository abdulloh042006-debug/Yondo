import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiError, type Schemas } from '../api/client';
import { hasKey, t } from '../i18n';
import { formatInstant } from '../lib/format';
import { useResource } from '../lib/useResource';
import { ErrorState, Loading, useToast } from '../ui/feedback';
import { TextArea } from '../ui/form';

type Message = Schemas['ChatMessageResponse'];
type Booking = Pick<Schemas['BookingResponse'], 'id' | 'status'>;
type Cursor = Pick<Message, 'created_at' | 'id'>;
const CHAT_OPEN = ['pending', 'accepted', 'confirmed', 'active'];
const PAGE = 50;

function systemText(code: string | null | undefined): string {
  const key = `sys.${code ?? ''}`;
  return hasKey(key) ? t(key) : t('bd.chat.system');
}

export function BookingChat({ booking, userId, blocked = false, blockPending = false }: {
  booking: Booking; userId: string; blocked?: boolean; blockPending?: boolean;
}) {
  const [pages, setPages] = useState<Cursor[]>([]);
  const cursor = pages.at(-1);
  const path = `/chat/bookings/${booking.id}`;
  const res = useResource((signal) => api.get<Message[]>(`${path}/messages`, {
    query: { limit: PAGE + 1, before: cursor?.created_at, before_id: cursor?.id }, signal,
  }), [path, cursor?.created_at, cursor?.id]);
  const toast = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const writable = !blockPending && !blocked && CHAT_OPEN.includes(booking.status);
  const reload = res.reload;
  const list = useRef<HTMLUListElement>(null);
  const messages = res.data?.slice(-PAGE) ?? [];
  const newest = messages.at(-1)?.id;
  const older = (res.data?.length ?? 0) > PAGE;

  // Pause while reading history or typing a send. A refresh on return keeps the
  // latest window current without replacing a page the reader is looking at.
  useEffect(() => {
    if (cursor || busy || !CHAT_OPEN.includes(booking.status)) return;
    const refresh = () => { if (!document.hidden) reload(); };
    const timer = window.setInterval(refresh, 8000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [reload, cursor, busy, booking.status]);

  useEffect(() => {
    if (!newest) return;
    // Scroll just this conversation, never the whole booking page. On a full
    // page, a new event changes the last ID without changing the message count.
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
    if (cursor) return;
    const read = () => {
      if (!document.hidden) void api.post(`${path}/read`).catch(() => {});
    };
    read();
    document.addEventListener('visibilitychange', read);
    return () => document.removeEventListener('visibilitychange', read);
  }, [path, newest, cursor]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy || !writable || cursor) return;
    setBusy(true);
    try {
      const m = await api.post<Message>(`${path}/messages`, { body, kind: 'text' });
      res.setData([...(res.data ?? []), m].slice(-PAGE - 1));
      reload(); // Reconcile concurrent replies and discard a poll begun before this send.
      setText('');
    } catch (error) {
      toast.push('bad', error instanceof ApiError ? error.message : t('common.actionFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="glass pad stack" aria-labelledby="bd-chat-h">
      <h2 id="bd-chat-h">{t('bd.chat.title')}</h2>
      {res.loading && !res.data ? (
        <Loading rows={2} />
      ) : res.error ? (
        <ErrorState error={res.error} onRetry={res.reload} />
      ) : !res.data?.length ? (
        <p className="muted">{t('bd.chat.empty')}</p>
      ) : (
        <ul ref={list} className="chat" aria-live="polite" aria-labelledby="bd-chat-h" tabIndex={0}>
          {messages.map((m) => {
            const who = m.kind === 'system' ? 'system' : m.sender_id === userId ? 'me' : 'them';
            return (
              <li key={m.id} className={`chat-msg ${who}`}>
                <span className="hint">
                  {who === 'system' ? t('bd.chat.system') : who === 'me' ? t('bd.chat.you') : t('bd.chat.them')} · {formatInstant(m.created_at)}
                </span>
                <span>{who === 'system' ? systemText(m.system_code) : m.body}</span>
              </li>
            );
          })}
        </ul>
      )}
      {(older || cursor) && (
        <div className="row">
          {older && <button type="button" className="btn sm ghost" disabled={busy} onClick={() => {
            const { created_at, id } = messages[0];
            setPages([...pages, { created_at, id }]);
          }}>{t('bd.chat.older')}</button>}
          {cursor && <button type="button" className="btn sm ghost" onClick={() => setPages(pages.slice(0, -1))}>
            {t('bd.chat.newer')}
          </button>}
          {pages.length > 1 && <button type="button" className="btn sm ghost" onClick={() => setPages([])}>
            {t('bd.chat.latest')}
          </button>}
        </div>
      )}
      {!cursor && !blockPending && (writable ? (
        <form className="stack" onSubmit={send} noValidate>
          <TextArea label={t('bd.chat.label')} rows={2} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} hint={t('bd.chat.note')} />
          <div><button className="btn" disabled={busy || !text.trim()}>{t('bd.chat.send')}</button></div>
        </form>
      ) : (
        <p className="hint">{t(blocked ? 'err.chat_blocked' : 'bd.chat.readOnly')}</p>
      ))}
    </section>
  );
}
