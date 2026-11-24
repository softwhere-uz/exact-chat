import { describe, expect, test } from 'bun:test';
import { dayKey, initialsOf, mergeMessages, prepareMessages, replyDraft, withStatus } from '../data/index.js';

const MIN = 60000, DAY = 86400000;
// 2026-11-23 12:00 UTC, a Monday.
const NOW = Date.UTC(2026, 10, 23, 12, 0);
const labels = { today: 'Today', yesterday: 'Yesterday', you: 'You', image: 'Photo' };
const base = { me: 'me', now: NOW, labels };
const rec = (id, at, authorId, extra = {}) => ({ id, at, authorId, authorName: authorId === 'me' ? 'Me Myself' : 'Ada Lovelace', body: `m${id}`, ...extra });

describe('dayKey', () => {
  test('reads the local day for an offset', () => {
    const lateUtc = Date.UTC(2026, 10, 23, 22, 30);
    expect(dayKey(lateUtc, 0)).toBe('2026-11-23');
    expect(dayKey(lateUtc, 300)).toBe('2026-11-24');
    expect(dayKey(lateUtc, -600)).toBe('2026-11-23');
  });
  test('follows an IANA zone, daylight saving time included', () => {
    // 2026-03-29 00:30 UTC is 01:30 in London (GMT), 2026-07-01 23:30 UTC is 00:30 the next day (BST).
    expect(dayKey(Date.UTC(2026, 2, 29, 0, 30), 0, 'Europe/London')).toBe('2026-03-29');
    expect(dayKey(Date.UTC(2026, 6, 1, 23, 30), 0, 'Europe/London')).toBe('2026-07-02');
    expect(dayKey(Date.UTC(2026, 6, 1, 23, 30), 0, 'Asia/Tashkent')).toBe('2026-07-02');
    expect(() => dayKey(0, 0, 5)).toThrow(TypeError);
  });
  test('refuses a non-number', () => {
    expect(() => dayKey('x')).toThrow(TypeError);
    expect(() => dayKey(0, Number.NaN)).toThrow(TypeError);
  });
});

describe('initialsOf', () => {
  test('takes the first and last words', () => {
    expect(initialsOf('Ada King Lovelace')).toBe('AL');
    expect(initialsOf('  grace  ')).toBe('G');
    expect(initialsOf('')).toBe('');
    expect(initialsOf(undefined)).toBe('');
  });
  test('upper-cases in the locale and keeps astral letters whole', () => {
    expect(initialsOf('ilk ırmak', 'tr')).toBe('İI');
    expect(initialsOf('𝒜da 𝒷')).toBe('𝒜𝒷');
    expect(initialsOf('Юлия Смирнова')).toBe('ЮС');
  });
});

describe('engines without formatToParts, or with English alone', () => {
  test('every helper works with no formatToParts and only an en-US formatter', () => {
    const RealFormat = Intl.DateTimeFormat;
    const asked = new Set();
    Intl.DateTimeFormat = function (locale, options) {
      asked.add(locale);
      const real = new RealFormat(locale, options);
      return { format: (d) => real.format(d) };
    };
    try {
      expect(dayKey(Date.UTC(2026, 6, 1, 23, 30), 0, 'Asia/Tashkent')).toBe('2026-07-02');
      const [m] = prepareMessages([rec('1', NOW, 'ada')], { ...base, timeZone: 'Asia/Tashkent', locale: 'uz' });
      expect(m.wall).toBe(NOW + 5 * 60 * MIN);
    } finally {
      Intl.DateTimeFormat = RealFormat;
    }
    expect([...asked]).toEqual(['en-US']);
  });
  test('midnight written as 24 is the day it starts', () => {
    const RealFormat = Intl.DateTimeFormat;
    Intl.DateTimeFormat = function () { return { format: () => '07/02/2026, 24:05:00' }; };
    try {
      expect(prepareMessages([rec('1', NOW, 'ada')], { ...base, timeZone: 'Asia/Tashkent' })[0].wall).toBe(Date.UTC(2026, 6, 2, 0, 5));
    } finally {
      Intl.DateTimeFormat = RealFormat;
    }
  });
});

describe('the app\'s own formatting', () => {
  test('format.time and format.day write the words from local fields', () => {
    const seen = [];
    const out = prepareMessages([rec('1', Date.UTC(2025, 0, 5, 23, 30), 'ada'), rec('2', NOW, 'ada')], {
      ...base, utcOffset: 60,
      format: {
        time: (f) => `${String(f.hour).padStart(2, '0')}.${String(f.minute).padStart(2, '0')}`,
        day: (f) => { seen.push(f); return f.daysAgo === 0 ? 'Bugun' : `${f.day}/${f.month}/${f.year}`; },
      },
    });
    expect(out.map((m) => m.time)).toEqual(['00.30', '13.00']);
    expect(out.map((m) => m.day)).toEqual(['6/1/2025', 'Bugun']);
    expect(seen[0]).toEqual({ at: Date.UTC(2025, 0, 5, 23, 30), year: 2025, month: 1, day: 6, weekday: 1, hour: 0, minute: 30, daysAgo: 686, sameYear: false });
  });
  test('an empty answer falls back to the labels, and those to Contract', () => {
    const recs = [rec('0', NOW - 9 * DAY, 'ada'), rec('1', NOW - DAY, 'ada'), rec('2', NOW, 'ada')];
    expect(prepareMessages(recs, { ...base, format: { day: () => '' } }).map((m) => m.day)).toEqual(['', 'Yesterday', 'Today']);
    expect(prepareMessages(recs, { ...base, labels: {} }).map((m) => [m.day, m.time, m.newDay])).toEqual([['', '', true], ['', '', true], ['', '', true]]);
  });
  test('refuses a formatter that is not a function', () => {
    expect(() => prepareMessages([], { ...base, format: { time: 'HH:mm' } })).toThrow(/format\.time/);
  });
  test('a record\'s own initials win', () => {
    expect(prepareMessages([rec('1', NOW, 'ada', { initials: 'Æ' })], base)[0].initials).toBe('Æ');
  });
});

describe('prepareMessages', () => {
  test('sorts, marks days, runs, sides and times', () => {
    const out = prepareMessages([
      rec('3', NOW - 2 * MIN, 'ada'),
      rec('1', NOW - DAY, 'ada'),
      rec('2', NOW - 3 * MIN, 'ada'),
      rec('4', NOW - 1 * MIN, 'me', { status: 'read' }),
    ], base);
    expect(out.map((m) => m.id)).toEqual(['1', '2', '3', '4']);
    expect(out.map((m) => m.day)).toEqual(['Yesterday', 'Today', '', '']);
    expect(out.map((m) => [m.first, m.last])).toEqual([[true, true], [true, false], [false, true], [true, true]]);
    expect(out.map((m) => m.mine)).toEqual([false, false, false, true]);
    expect(out[1].wall).toBe(NOW - 3 * MIN);
    expect(out[1].wallNow).toBe(NOW);
    expect(out[0].initials).toBe('AL');
    expect(out[3].status).toBe('read');
  });

  test('a gap longer than runGap starts a new run', () => {
    const out = prepareMessages([rec('1', NOW - 30 * MIN, 'ada'), rec('2', NOW, 'ada')], base);
    expect(out.map((m) => [m.first, m.last])).toEqual([[true, true], [true, true]]);
    const loose = prepareMessages([rec('1', NOW - 30 * MIN, 'ada'), rec('2', NOW, 'ada')], { ...base, runGap: 60 * MIN });
    expect(loose.map((m) => [m.first, m.last])).toEqual([[true, false], [false, true]]);
  });

  test('applies the offset to days and times', () => {
    const at = Date.UTC(2026, 10, 22, 23, 30);
    const [m] = prepareMessages([rec('1', at, 'ada')], { ...base, utcOffset: 120 });
    expect(m.day).toBe('Today');
    expect(m.wall).toBe(Date.UTC(2026, 10, 23, 1, 30));
  });

  test('an IANA zone sets the times of a summer and a winter message apart', () => {
    const summer = Date.UTC(2026, 6, 1, 11, 0), winter = Date.UTC(2026, 0, 15, 11, 0);
    const out = prepareMessages([rec('1', winter, 'ada'), rec('2', summer, 'ada')], { ...base, timeZone: 'Europe/London' });
    expect(out.map((m) => new Date(m.wall).toISOString().slice(11, 16))).toEqual(['11:00', '12:00']);
  });

  test('drops status on others\' messages', () => {
    const [m] = prepareMessages([rec('1', NOW, 'ada', { status: 'sent' })], base);
    expect(m.status).toBe('');
  });

  test('quotes the answered message, or the preview when it is not loaded', () => {
    const out = prepareMessages([
      rec('1', NOW - 5 * MIN, 'me', { body: 'Lunch?' }),
      rec('2', NOW - 4 * MIN, 'ada', { body: '', image: 'https://x/p.jpg', imageWidth: 800, imageHeight: 600 }),
      rec('3', NOW - 3 * MIN, 'ada', { replyTo: '1', body: 'Yes' }),
      rec('4', NOW - 2 * MIN, 'me', { replyTo: '2' }),
      rec('5', NOW - 1 * MIN, 'me', { replyTo: 'old', replyPreview: { author: 'Ada Lovelace', body: 'Earlier' } }),
    ], base);
    expect([out[2].replyId, out[2].replyAuthor, out[2].replyBody]).toEqual(['1', 'You', 'Lunch?']);
    expect([out[3].replyAuthor, out[3].replyBody]).toEqual(['Ada Lovelace', 'Photo']);
    expect([out[4].replyId, out[4].replyAuthor, out[4].replyBody]).toEqual(['old', 'Ada Lovelace', 'Earlier']);
    expect(out[1].imageRatio).toBe(1.3333);
    expect(out[0].replyId).toBe('');
  });

  test('a long quote is cut to one line of 140 characters', () => {
    const long = 'word '.repeat(60) + '\nend';
    const out = prepareMessages([rec('1', NOW - MIN, 'ada', { body: long }), rec('2', NOW, 'me', { replyTo: '1' })], base);
    expect(Array.from(out[1].replyBody).length).toBeLessThanOrEqual(140);
    expect(out[1].replyBody.endsWith('…')).toBe(true);
    expect(out[1].replyBody.includes('\n')).toBe(false);
    expect(out[0].body).toBe(long);
  });

  test('deletable follows the policy, and a record overrides it', () => {
    const records = [rec('1', NOW - MIN, 'ada'), rec('2', NOW, 'me'), rec('3', NOW + 1, 'ada', { deletable: true })];
    expect(prepareMessages(records, base).map((m) => m.deletable)).toEqual([false, true, true]);
    expect(prepareMessages(records, { ...base, deletable: 'all' }).map((m) => m.deletable)).toEqual([true, true, true]);
    expect(prepareMessages(records, { ...base, deletable: 'none' }).map((m) => m.deletable)).toEqual([false, false, true]);
  });

  test('fills every ChatMessage field with the right type', () => {
    const [m] = prepareMessages([{ id: 'x', at: NOW, authorId: 'ada' }], base);
    const types = { id: 'string', body: 'string', mine: 'boolean', author: 'string', avatar: 'string', initials: 'string', wall: 'number', wallNow: 'number', time: 'string', newDay: 'boolean', day: 'string', status: 'string', image: 'string', imageAlt: 'string', imageRatio: 'number', replyId: 'string', replyAuthor: 'string', replyBody: 'string', deletable: 'boolean', first: 'boolean', last: 'boolean' };
    expect(Object.keys(m).sort()).toEqual(Object.keys(types).sort());
    for (const [k, t] of Object.entries(types)) expect(typeof m[k]).toBe(t);
  });

  test('does not change the records it is given', () => {
    const records = [rec('2', NOW, 'ada'), rec('1', NOW - MIN, 'ada')];
    const copy = JSON.parse(JSON.stringify(records));
    prepareMessages(records, base);
    expect(records).toEqual(copy);
  });

  test('refuses bad input', () => {
    expect(() => prepareMessages(null, base)).toThrow(TypeError);
    expect(() => prepareMessages([], { me: 'me' })).toThrow(TypeError);
    expect(() => prepareMessages([{ id: '', at: NOW }], base)).toThrow(/id/);
    expect(() => prepareMessages([{ id: 'a', at: 'now' }], base)).toThrow(/at/);
    expect(() => prepareMessages([{ id: 'a', at: NOW, status: 'lost' }], base)).toThrow(/status/);
    expect(() => prepareMessages([], { ...base, deletable: 'some' })).toThrow(/deletable/);
  });

  test('a thousand messages prepare quickly', () => {
    const many = Array.from({ length: 1000 }, (_, i) => rec(String(i), NOW - (1000 - i) * 7 * MIN, i % 3 ? 'ada' : 'me'));
    const t0 = performance.now();
    const out = prepareMessages(many, base);
    expect(out.length).toBe(1000);
    expect(performance.now() - t0).toBeLessThan(500);
  });
});

describe('replyDraft', () => {
  const msgs = prepareMessages([rec('1', NOW - MIN, 'me', { body: 'Hi' }), rec('2', NOW, 'ada', { body: '', image: 'u' })], base);
  test('names the author, with you for own messages', () => {
    expect(replyDraft(msgs, '1', 'You')).toEqual({ id: '1', author: 'You', body: 'Hi' });
    expect(replyDraft(msgs, '2', 'You', 'Photo')).toEqual({ id: '2', author: 'Ada Lovelace', body: 'Photo' });
  });
  test('is empty for a missing id', () => {
    expect(replyDraft(msgs, 'nope')).toEqual({ id: '', author: '', body: '' });
    expect(replyDraft(null, '1')).toEqual({ id: '', author: '', body: '' });
  });
});

describe('mergeMessages and withStatus', () => {
  test('merges by id, incoming wins, sorted', () => {
    const a = [rec('2', 20, 'x'), rec('3', 30, 'x')];
    const b = [rec('1', 10, 'x'), { ...rec('3', 30, 'x'), body: 'new' }];
    const out = mergeMessages(a, b);
    expect(out.map((r) => r.id)).toEqual(['1', '2', '3']);
    expect(out[2].body).toBe('new');
    expect(a[1].body).toBe('m3');
  });
  test('withStatus returns a copy', () => {
    const r = rec('1', 1, 'me', { status: 'sending' });
    const s = withStatus(r, 'failed');
    expect(s.status).toBe('failed');
    expect(r.status).toBe('sending');
    expect(() => withStatus(r, 'lost')).toThrow(TypeError);
  });
});
