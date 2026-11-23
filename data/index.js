// exact-chat/data: the data side of exact-chat, for an app's data module
// (app.ts). Pure functions with no imports and no clock, so Exact's data
// runtime takes them on every platform. They turn the app's own message
// records into the `ChatMessage` rows the Contract components draw: day
// separators and times in the person's language, runs by one author,
// initials, reply previews and which messages may be deleted.

const DAY = 86400000;
const MINUTE = 60000;
const DEFAULT_RUN_GAP = 5 * MINUTE;
const QUOTE_LENGTH = 140;
const STATUSES = new Set(['', 'sending', 'sent', 'delivered', 'read', 'failed']);

const isFiniteNumber = (n) => typeof n === 'number' && Number.isFinite(n);
const text = (v) => (typeof v === 'string' ? v : '');
// A quote's first `QUOTE_LENGTH` characters on one line, with an ellipsis
// when cut. Letters outside the Basic Multilingual Plane count as one.
const shorten = (s) => {
  const chars = Array.from(s.replace(/\s+/gu, ' ').trim());
  return chars.length > QUOTE_LENGTH ? `${chars.slice(0, QUOTE_LENGTH - 1).join('').trimEnd()}…` : chars.join('');
};

function checkOffset(utcOffset) {
  if (!isFiniteNumber(utcOffset)) throw new TypeError('exact-chat: utcOffset must be a finite number of minutes east of UTC');
  return utcOffset;
}

/**
 * The local calendar day of `at` (ms since the epoch) as "YYYY-MM-DD", for a
 * zone `utcOffset` minutes east of UTC (Exact's `exactTime().utcOffset`), or
 * in the IANA `timeZone` when one is given (`exactTime().timeZone`).
 * @param {number} at
 * @param {number} [utcOffset]
 * @param {string} [timeZone]
 * @returns {string}
 */
export function dayKey(at, utcOffset = 0, timeZone) {
  if (!isFiniteNumber(at)) throw new TypeError('dayKey: at must be a finite number of milliseconds');
  return new Date(makeZone(utcOffset, timeZone).day(at) * DAY).toISOString().slice(0, 10);
}

// Where days begin: a fixed offset (minutes east of UTC), or an IANA zone,
// which also gets a past instant's daylight saving time right. `day(at)`
// is a whole-day index; `date(at)` and `tz` feed Intl formatters.
function makeZone(utcOffset, timeZone) {
  checkOffset(utcOffset);
  if (timeZone === undefined || timeZone === '') {
    return { tz: 'UTC', date: (at) => new Date(at + utcOffset * MINUTE), day: (at) => Math.floor((at + utcOffset * MINUTE) / DAY) };
  }
  if (typeof timeZone !== 'string') throw new TypeError('exact-chat: timeZone must be an IANA zone name');
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const day = (at) => {
    const parts = Object.fromEntries(ymd.formatToParts(new Date(at)).map((p) => [p.type, p.value]));
    return Math.floor(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) / DAY);
  };
  return { tz: timeZone, date: (at) => new Date(at), day };
}

/**
 * Up to two initials of a name, in upper case for `locale`
 * ("Ada Lovelace" → "AL", "ada" → "A", "" → ""). Letters outside the Basic
 * Multilingual Plane count as one.
 * @param {string} name
 * @param {string} [locale]
 * @returns {string}
 */
export function initialsOf(name, locale) {
  const words = text(name).trim().split(/\s+/u).filter(Boolean);
  if (words.length === 0) return '';
  const firstChar = (w) => Array.from(w)[0] ?? '';
  const picked = words.length === 1 ? [firstChar(words[0])] : [firstChar(words[0]), firstChar(words[words.length - 1])];
  return picked.join('').toLocaleUpperCase(locale);
}

function formatters(locale, hour12, timeZone) {
  const time = { hour: 'numeric', minute: '2-digit', timeZone };
  if (typeof hour12 === 'boolean') time.hour12 = hour12;
  return {
    time: new Intl.DateTimeFormat(locale, time),
    weekday: new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone }),
    date: new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone }),
    dateYear: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone }),
    year: new Intl.DateTimeFormat('en', { year: 'numeric', timeZone }),
  };
}

/**
 * The words of a day separator: the app's `today` or `yesterday` label,
 * the weekday within the last week, the date this year, else the date with
 * its year, in `locale`.
 * @param {number} at
 * @param {{now: number, utcOffset?: number, timeZone?: string, locale?: string, labels?: {today?: string, yesterday?: string}}} options
 * @returns {string}
 */
export function dayLabel(at, options) {
  const { now, utcOffset = 0, timeZone, locale, labels = {} } = options ?? {};
  if (!isFiniteNumber(at)) throw new TypeError('dayLabel: at must be a finite number of milliseconds');
  if (!isFiniteNumber(now)) throw new TypeError('dayLabel: options.now must be a finite number of milliseconds');
  const zone = makeZone(utcOffset, timeZone);
  return labelFor(at, now, zone, formatters(locale, undefined, zone.tz), labels);
}

function labelFor(at, now, zone, f, labels) {
  const ago = zone.day(now) - zone.day(at);
  const local = zone.date(at);
  if (ago === 0 && text(labels.today)) return labels.today;
  if (ago === 1 && text(labels.yesterday)) return labels.yesterday;
  if (ago >= 0 && ago < 7) return f.weekday.format(local);
  const sameYear = f.year.format(local) === f.year.format(zone.date(now));
  return (sameYear ? f.date : f.dateYear).format(local);
}

function checkRecord(r, i) {
  if (r === null || typeof r !== 'object') throw new TypeError(`prepareMessages: record ${i} is not an object`);
  if (typeof r.id !== 'string' || r.id === '') throw new TypeError(`prepareMessages: record ${i} needs a non-empty string id`);
  if (!isFiniteNumber(r.at)) throw new TypeError(`prepareMessages: record ${r.id} needs a finite \`at\` (ms since the epoch)`);
  const status = text(r.status);
  if (!STATUSES.has(status)) throw new TypeError(`prepareMessages: record ${r.id} has an unknown status "${status}"`);
}

function canDelete(policy, record, mine) {
  if (typeof record.deletable === 'boolean') return record.deletable;
  if (policy === 'all') return true;
  if (policy === 'none') return false;
  return mine;
}

function ratioOf(r) {
  const w = r.imageWidth, h = r.imageHeight;
  return isFiniteNumber(w) && isFiniteNumber(h) && w > 0 && h > 0 ? Math.round((w / h) * 10000) / 10000 : 0;
}

/**
 * Turns the app's records (oldest first, or in any order: they are sorted by
 * `at`, then `id`) into exact-chat's `ChatMessage` rows.
 *
 * A record: `{id, at, authorId, authorName?, avatar?, body?, status?,
 * image?, imageAlt?, imageWidth?, imageHeight?, replyTo?, replyPreview?,
 * deletable?}`. `replyTo` is the id of the message it answers; when that
 * message is not among `records` (not loaded yet), `replyPreview`
 * (`{author, body}`) is quoted instead. A quote is one line of at most 140
 * characters, ending in "…" when cut.
 *
 * Options: `me` (the person's author id), `now` (ms, for Today and
 * Yesterday), `utcOffset` (minutes east of UTC) or `timeZone` (an IANA
 * zone, which wins: Exact's `exactTime().timeZone`), `locale` (Exact's
 * `exactTime().formatLocale` writes times in the device's hour cycle), `hour12`,
 * `labels` (`today`, `yesterday`, `you` for the person's own name in a
 * quote, `image` for a quoted picture with no words), `runGap` (ms between
 * two messages that still share a run, default five minutes) and
 * `deletable` (`"mine"`, the default, `"all"` or `"none"`; a record's own
 * `deletable` wins).
 * @param {object[]} records
 * @param {object} options
 * @returns {object[]}
 */
export function prepareMessages(records, options) {
  if (!Array.isArray(records)) throw new TypeError('prepareMessages: records must be an array');
  const { me = '', now, utcOffset = 0, timeZone, locale, hour12, labels = {}, runGap = DEFAULT_RUN_GAP, deletable = 'mine' } = options ?? {};
  if (!isFiniteNumber(now)) throw new TypeError('prepareMessages: options.now must be a finite number of milliseconds');
  const zone = makeZone(utcOffset, timeZone);
  if (!['mine', 'all', 'none'].includes(deletable)) throw new TypeError('prepareMessages: options.deletable must be "mine", "all" or "none"');
  records.forEach(checkRecord);
  const f = formatters(locale, hour12, zone.tz);
  const sorted = [...records].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const byId = new Map(sorted.map((r) => [r.id, r]));
  const authorOf = (r) => (r.authorId === me ? text(labels.you) || text(r.authorName) : text(r.authorName));
  const quotedBody = (r) => text(r.body) || (text(r.image) ? text(labels.image) : '');
  const sameRun = (a, b) => a !== undefined && b !== undefined && a.authorId === b.authorId
    && zone.day(a.at) === zone.day(b.at) && Math.abs(b.at - a.at) <= runGap;
  return sorted.map((r, i) => {
    const prev = sorted[i - 1], next = sorted[i + 1];
    const mine = r.authorId === me;
    const newDay = prev === undefined || zone.day(prev.at) !== zone.day(r.at);
    const replyId = text(r.replyTo);
    const quoted = replyId ? byId.get(replyId) : undefined;
    const preview = r.replyPreview ?? {};
    return {
      id: r.id,
      body: text(r.body),
      mine,
      author: text(r.authorName),
      avatar: text(r.avatar),
      initials: initialsOf(r.authorName, locale),
      time: f.time.format(zone.date(r.at)),
      day: newDay ? labelFor(r.at, now, zone, f, labels) : '',
      status: mine ? text(r.status) : '',
      image: text(r.image),
      imageAlt: text(r.imageAlt),
      imageRatio: ratioOf(r),
      replyId,
      replyAuthor: quoted ? authorOf(quoted) : text(preview.author),
      replyBody: shorten(quoted ? quotedBody(quoted) : text(preview.body)),
      deletable: canDelete(deletable, r, mine),
      first: !sameRun(prev, r),
      last: !sameRun(r, next),
    };
  });
}

/**
 * The composer's reply draft for message `id` among prepared `messages`:
 * `{id, author, body}`, or the empty draft (`id` "") when it is not there.
 * `you` names the person's own messages.
 * @param {object[]} messages
 * @param {string} id
 * @param {string} [you]
 * @param {string} [imageLabel]
 * @returns {{id: string, author: string, body: string}}
 */
export function replyDraft(messages, id, you = '', imageLabel = '') {
  const m = Array.isArray(messages) ? messages.find((x) => x && x.id === id) : undefined;
  if (!m || !id) return { id: '', author: '', body: '' };
  return { id: m.id, author: m.mine && you ? you : m.author, body: m.body || (m.image ? imageLabel : '') };
}

/**
 * Merges two lists of records by id (a record in `incoming` replaces one in
 * `current`), sorted by `at`, then `id`: for an older page, a live arrival
 * or the server's copy of an optimistic send.
 * @param {object[]} current
 * @param {object[]} incoming
 * @returns {object[]}
 */
export function mergeMessages(current, incoming) {
  if (!Array.isArray(current) || !Array.isArray(incoming)) throw new TypeError('mergeMessages: both arguments must be arrays');
  const byId = new Map();
  for (const r of current) byId.set(r.id, r);
  for (const r of incoming) byId.set(r.id, r);
  return [...byId.values()].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * A record with its status changed (a new object: the old one is kept).
 * @param {object} record
 * @param {"sending"|"sent"|"delivered"|"read"|"failed"} status
 * @returns {object}
 */
export function withStatus(record, status) {
  if (!STATUSES.has(status) || status === '') throw new TypeError(`withStatus: unknown status "${status}"`);
  return { ...record, status };
}
