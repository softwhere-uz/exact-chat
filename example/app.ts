// The exact-chat example's data module: a pretend conversation with Ada,
// kept in memory. A real app keeps its records wherever it likes (a server,
// SQLite) and hands them to `prepareMessages` the same way.
import type { Answer, Result, Sources } from './app.contract.d.ts';
import { prepareMessages, withStatus, type ChatRecord } from 'exact-chat/data';

export const grants = '';

const ME = 'me', ADA = 'ada';
const MINUTE = 60000, DAY = 86400000;
const HISTORY = 600;
const LINES = [
  'Morning! Did you see the new engine drawings?',
  'Not yet, sending them over?',
  'The mill cards arrived today.',
  'Can we meet at noon?',
  'I think the loop needs one more variable.',
  'Note G is finally done ✨',
  'Tea first, then the tables.',
  'That bracket is in the wrong place.',
  'Running late, ten minutes.',
  'Long message coming up: the store holds the numbers, the mill operates on them, and the cards say which operation comes next, so one machine can follow any rule we can write down.',
];
const PHOTOS = [
  { image: 'assets/sunset.jpg', imageWidth: 800, imageHeight: 600, imageAlt: 'An orange sunset over dark hills' },
  { image: 'assets/mountain.jpg', imageWidth: 600, imageHeight: 800, imageAlt: 'A green mountain with a snowy peak' },
];

let records: ChatRecord[] = [];
let seededAt = 0;
let next = HISTORY + 1;

// The history: 600 messages over the ten days before the launch, by both
// people, with a reply and a photo now and then. Deterministic, so tests can
// name a message by id.
function seed(now: number) {
  if (seededAt !== 0) return;
  seededAt = now;
  const start = now - 10 * DAY;
  records = Array.from({ length: HISTORY }, (_, k) => {
    const i = k + 1, at = start + Math.floor((k * 10 * DAY) / HISTORY) + (k % 3) * MINUTE;
    const authorId = i % 3 === 0 ? ME : ADA;
    const r: ChatRecord = { id: String(i), at, authorId, authorName: authorId === ME ? 'Me' : 'Ada Lovelace', body: LINES[i % LINES.length], status: authorId === ME ? 'read' : '' };
    if (i % 25 === 0) return { ...r, authorId: ADA, authorName: 'Ada Lovelace', status: '', body: i % 50 === 0 ? '' : 'Look at this', ...PHOTOS[(i / 25) % 2] };
    if (i % 7 === 0 && i > 1) return { ...r, replyTo: String(i - 1) };
    return r;
  });
}

const sources: Sources = {
  loadThread: ([limit, utcOffset, timeZone, locale, today, yesterday, you, image, now]): Result<'loadThread'> => {
    seed(now);
    const window = records.slice(Math.max(0, records.length - limit));
    const preview = (id: string) => records.find((r) => r.id === id);
    // A quoted message older than the window is quoted from the whole history.
    const withPreviews = window.map((r) => {
      const q = r.replyTo ? preview(r.replyTo) : undefined;
      return q ? { ...r, replyPreview: { author: q.authorId === ME ? you : q.authorName ?? '', body: q.body || image } } : r;
    });
    return {
      messages: prepareMessages(withPreviews, { me: ME, now, utcOffset, timeZone, locale, labels: { today, yesterday, you, image } }),
      hasOlder: window.length < records.length,
    };
  },
  sendMessage: ([body, replyTo, at]): Result<'sendMessage'> => {
    records = [...records, { id: String(next++), at, authorId: ME, authorName: 'Me', body, status: 'sending', ...(replyTo ? { replyTo } : {}) }];
    return { ok: true };
  },
  // The network's answer to every send in flight: sent, or failed offline.
  settleSends: ([offline]): Result<'settleSends'> => {
    records = records.map((r) => (r.status === 'sending' ? withStatus(r, offline ? 'failed' : 'sent') : r));
    return { ok: true };
  },
  retryMessage: ([id]): Result<'retryMessage'> => {
    records = records.map((r) => (r.id === id && r.status === 'failed' ? withStatus(r, 'sending') : r));
    return { ok: true };
  },
  removeMessage: ([id]): Result<'removeMessage'> => {
    records = records.filter((r) => r.id !== id);
    return { ok: true };
  },
  // Ada reads everything sent and answers; every third answer is a photo.
  incoming: ([at]): Result<'incoming'> => {
    const n = next++;
    const read = records.map((r) => (r.authorId === ME && (r.status === 'sent' || r.status === 'delivered') ? withStatus(r, 'read') : r));
    const answer: ChatRecord = n % 3 === 0
      ? { id: String(n), at, authorId: ADA, authorName: 'Ada Lovelace', body: '', ...PHOTOS[n % 2] }
      : { id: String(n), at, authorId: ADA, authorName: 'Ada Lovelace', body: LINES[n % LINES.length] };
    records = [...read, answer];
    return { ok: true };
  },
};
export const answer: Answer = (source, args, store, storage, native) => sources[source](args, store, storage, native);
