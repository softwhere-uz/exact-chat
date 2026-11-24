// Types for exact-chat/data. `ChatMessage` matches the Contract shape of the
// same name in exact-chat's index.contract.

export type ChatStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';

/** One message as the app keeps it. */
export interface ChatRecord {
  id: string;
  /** Milliseconds since the epoch. */
  at: number;
  authorId: string;
  authorName?: string;
  /** Overrides the initials made from `authorName`. */
  initials?: string;
  /** An image URL for the author's avatar. */
  avatar?: string;
  body?: string;
  /** The person's own messages only; others' are drawn with none. */
  status?: ChatStatus | '';
  /** A picture by URL. */
  image?: string;
  imageAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
  /** The id of the message this one answers. */
  replyTo?: string;
  /** Quoted when the answered message is not among the records. */
  replyPreview?: { author: string; body: string };
  /** Overrides the `deletable` policy for this record. */
  deletable?: boolean;
}

/** One row of exact-chat's transcript (the Contract shape `ChatMessage`). */
export interface ChatMessage {
  id: string;
  body: string;
  mine: boolean;
  author: string;
  avatar: string;
  initials: string;
  /** The local wall time, in ms as if it were UTC. */
  wall: number;
  /** The same, for `now`. */
  wallNow: number;
  /** The app's own words for the time, or "" for Contract's `formatTime`. */
  time: string;
  /** The message opens a local day. */
  newDay: boolean;
  /** The app's own words for the day pill, or "" for Contract's `formatDay`. */
  day: string;
  status: string;
  image: string;
  imageAlt: string;
  imageRatio: number;
  replyId: string;
  replyAuthor: string;
  replyBody: string;
  deletable: boolean;
  first: boolean;
  last: boolean;
}

/** A message's local calendar fields, for the app's own formatters. */
export interface ChatDateFields {
  at: number;
  year: number;
  /** 1 to 12. */
  month: number;
  day: number;
  /** 0 Sunday to 6 Saturday. */
  weekday: number;
  hour: number;
  minute: number;
  /** Local days before now: 0 today, 1 yesterday, negative in the future. */
  daysAgo: number;
  sameYear: boolean;
}

/** The app's own formatters. Returning "" leaves the words to Contract. */
export interface ChatFormat {
  time?: (fields: ChatDateFields) => string;
  day?: (fields: ChatDateFields) => string;
}

export interface ChatLabels {
  today?: string;
  yesterday?: string;
  /** The person's own name in a quote ("You"). */
  you?: string;
  /** A quoted picture with no words ("Photo"). */
  image?: string;
}

export interface PrepareOptions {
  /** The person's own author id. */
  me: string;
  /** Now, in ms since the epoch (data code has no clock: pass it in). */
  now: number;
  /** Minutes east of UTC (Exact's `exactTime().utcOffset`). Default 0. */
  utcOffset?: number;
  /** An IANA zone (Exact's `exactTime().timeZone`); wins over `utcOffset`. */
  timeZone?: string;
  /** The locale that upper-cases initials. */
  locale?: string;
  /** The app's own words for times and day pills. */
  format?: ChatFormat;
  labels?: ChatLabels;
  /** Ms between two messages that still share a run. Default five minutes. */
  runGap?: number;
  /** Who may delete what. Default "mine". */
  deletable?: 'mine' | 'all' | 'none';
}

export function prepareMessages(records: ChatRecord[], options: PrepareOptions): ChatMessage[];
export function dayKey(at: number, utcOffset?: number, timeZone?: string): string;
export function initialsOf(name: string, locale?: string): string;
export function replyDraft(messages: ChatMessage[], id: string, you?: string, imageLabel?: string): { id: string; author: string; body: string };
export function mergeMessages<T extends { id: string; at: number }>(current: T[], incoming: T[]): T[];
export function withStatus<T extends object>(record: T, status: ChatStatus): T & { status: ChatStatus };
