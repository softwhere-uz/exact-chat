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
  time: string;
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
  locale?: string;
  hour12?: boolean;
  labels?: ChatLabels;
  /** Ms between two messages that still share a run. Default five minutes. */
  runGap?: number;
  /** Who may delete what. Default "mine". */
  deletable?: 'mine' | 'all' | 'none';
}

export function prepareMessages(records: ChatRecord[], options: PrepareOptions): ChatMessage[];
export function dayKey(at: number, utcOffset?: number, timeZone?: string): string;
export function dayLabel(at: number, options: { now: number; utcOffset?: number; timeZone?: string; locale?: string; labels?: ChatLabels }): string;
export function initialsOf(name: string, locale?: string): string;
export function replyDraft(messages: ChatMessage[], id: string, you?: string, imageLabel?: string): { id: string; author: string; body: string };
export function mergeMessages<T extends { id: string; at: number }>(current: T[], incoming: T[]): T[];
export function withStatus<T extends object>(record: T, status: ChatStatus): T & { status: ChatStatus };
