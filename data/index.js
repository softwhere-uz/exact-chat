// exact-chat/data: the data side of exact-chat, for an app's data module
// (app.ts). Pure functions with no imports and no clock, so Exact's data
// runtime takes them on every platform. They turn the app's own message
// records into the `ChatMessage` rows the Contract components draw: local
// wall times, where days begin, runs by one author, initials, reply previews
// and which messages may be deleted.
//
// Words are not written here: data code's `Intl` has English alone on
// Android and no `formatToParts` on Apple, so the components write times and
// days with Contract's `formatTime` and `formatDay`, which know every
// language on every host. An app's own formatters (`format`) win.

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
  return new Date(dayOf(wallClock(utcOffset, timeZone)(at)) * DAY).toISOString().slice(0, 10);
}

const dayOf = (wall) => Math.floor(wall / DAY);

// A zone as a function from an instant to its local wall time, in ms as if
// it were UTC: a fixed offset (minutes east of UTC), or an IANA zone, which
// also gets a past instant's daylight saving time right. One en-US formatter
// serves every call, and its numbers are read in order: Apple's engine has no
// `formatToParts`, and Android's has English alone.
function wallClock(utcOffset, timeZone) {
  checkOffset(utcOffset);
  if (timeZone === undefined || timeZone === '') return (at) => at + utcOffset * MINUTE;
  if (typeof timeZone !== 'string') throw new TypeError('exact-chat: timeZone must be an IANA zone name');
  const f = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return (at) => {
    const [month, day, year, hour, minute, second] = f.format(new Date(at)).match(/\d+/gu).map(Number);
    // Some engines write midnight as 24.
    return Date.UTC(year, month - 1, day, hour % 24, minute, second);
  };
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
  return picked.join('').toLocaleUpperCase(locale || undefined);
}

// What an app's own formatter is given: the instant, its local calendar
// fields (`month` 1 to 12, `weekday` 0 Sunday to 6) and how many local days
// before now it is (0 today, 1 yesterday, negative in the future).
function fieldsOf(at, wall, wallNow) {
  const d = new Date(wall);
  return {
    at,
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    weekday: d.getUTCDay(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    daysAgo: dayOf(wallNow) - dayOf(wall),
    sameYear: d.getUTCFullYear() === new Date(wallNow).getUTCFullYear(),
  };
}

// A day pill's own words: the app's formatter, else its `today` and
// `yesterday`, else "" (the component's `formatDay` writes it).
function dayWords(fields, format, labels) {
  const own = format.day ? text(format.day(fields)) : '';
  if (own) return own;
  if (fields.daysAgo === 0) return text(labels.today);
  if (fields.daysAgo === 1) return text(labels.yesterday);
  return '';
}

function checkFormat(format) {
  for (const key of ['time', 'day']) {
    if (format[key] !== undefined && typeof format[key] !== 'function') throw new TypeError(`prepareMessages: options.format.${key} must be a function`);
  }
  return format;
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
 * A record: `{id, at, authorId, authorName?, initials?, avatar?, body?, status?,
 * image?, imageAlt?, imageWidth?, imageHeight?, replyTo?, replyPreview?,
 * deletable?}`. `replyTo` is the id of the message it answers; when that
 * message is not among `records` (not loaded yet), `replyPreview`
 * (`{author, body}`) is quoted instead. A quote is one line of at most 140
 * characters, ending in "…" when cut.
 *
 * Options: `me` (the person's author id), `now` (ms, for Today and
 * Yesterday), `utcOffset` (minutes east of UTC) or `timeZone` (an IANA
 * zone, which wins: Exact's `exactTime().timeZone`), `locale` (for upper-casing
 * initials), `format` (`time` and `day`, the app's own formatters, each given
 * `{at, year, month, day, weekday, hour, minute, daysAgo, sameYear}` in local
 * time; "" leaves it to Contract's `formatTime` or `formatDay`),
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
  const { me = '', now, utcOffset = 0, timeZone, locale, format = {}, labels = {}, runGap = DEFAULT_RUN_GAP, deletable = 'mine' } = options ?? {};
  if (!isFiniteNumber(now)) throw new TypeError('prepareMessages: options.now must be a finite number of milliseconds');
  const wallOf = wallClock(utcOffset, timeZone);
  if (!['mine', 'all', 'none'].includes(deletable)) throw new TypeError('prepareMessages: options.deletable must be "mine", "all" or "none"');
  records.forEach(checkRecord);
  checkFormat(format);
  const wallNow = wallOf(now);
  const sorted = [...records].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const walls = sorted.map((r) => wallOf(r.at));
  const byId = new Map(sorted.map((r) => [r.id, r]));
  const authorOf = (r) => (r.authorId === me ? text(labels.you) || text(r.authorName) : text(r.authorName));
  const quotedBody = (r) => text(r.body) || (text(r.image) ? text(labels.image) : '');
  const sameDay = (i, j) => dayOf(walls[i]) === dayOf(walls[j]);
  // Messages i and i + 1 share a run.
  const joined = (i) => i >= 0 && i + 1 < sorted.length && sorted[i].authorId === sorted[i + 1].authorId
    && sameDay(i, i + 1) && sorted[i + 1].at - sorted[i].at <= runGap;
  return sorted.map((r, i) => {
    const mine = r.authorId === me;
    const newDay = i === 0 || !sameDay(i - 1, i);
    const fields = fieldsOf(r.at, walls[i], wallNow);
    const replyId = text(r.replyTo);
    const quoted = replyId ? byId.get(replyId) : undefined;
    const preview = r.replyPreview ?? {};
    return {
      id: r.id,
      body: text(r.body),
      mine,
      author: text(r.authorName),
      avatar: text(r.avatar),
      initials: text(r.initials) || initialsOf(r.authorName, locale),
      wall: walls[i],
      wallNow,
      time: format.time ? text(format.time(fields)) : '',
      newDay,
      day: newDay ? dayWords(fields, format, labels) : '',
      status: mine ? text(r.status) : '',
      image: text(r.image),
      imageAlt: text(r.imageAlt),
      imageRatio: ratioOf(r),
      replyId,
      replyAuthor: quoted ? authorOf(quoted) : text(preview.author),
      replyBody: shorten(quoted ? quotedBody(quoted) : text(preview.body)),
      deletable: canDelete(deletable, r, mine),
      first: !joined(i - 1),
      last: !joined(i),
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
