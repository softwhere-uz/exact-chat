# exact-chat

A chat UI kit for [Expo Exact](https://github.com/expo/exact), written in Contract alone: lists, boxes, text and images, with no native code. Every Exact host draws it the same way.

[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

It talks to no server. Your app passes the messages and handles every write (send, retry, delete, load older), so it works with any backend: your REST API, a WebSocket, SQLite, Convex, Snapback or a pretend friend in `app.ts`, as in the example.

The package has:

- **Components:** `ChatThread` (the whole conversation) and the pieces it is made of, for your own layouts: `ChatBubble`, `ChatQuote`, `ChatDay`, `ChatAvatar`, `ChatTyping`, `ChatComposer` and `ChatReplyBar`.
- **Records:** `ChatMessage`, `ChatReplyDraft` and `ChatStrings`.
- **Data helpers** for `app.ts`, in `exact-chat/data`: `prepareMessages` turns your records into `ChatMessage`s (day separators and times in the person's language, runs by one author, initials, reply quotes, who may delete what), plus `replyDraft`, `mergeMessages`, `withStatus`, `dayLabel`, `dayKey` and `initialsOf`.

## Features

- **Transcript.** A virtualized list that opens at the newest message and follows each new one, so thousands of messages scroll smoothly. Your own new message brings the transcript back to the end.
- **Load older.** Reaching the top asks your `loadOlder` action for one page. The older messages land above the reader's place, which is kept, and a small "loading earlier messages" status shows meanwhile.
- **Bubbles.** Your messages sit at the end side in the accent colour; others' at the start side on a neutral fill. Each shows its time under it. Line breaks are kept and long words and links wrap.
- **Runs and avatars.** Messages by one author within five minutes form a run: the avatar (a picture by URL, or initials) shows beside the last one, and the author's name over the first (for group chats, with `showAuthors`).
- **Day separators.** A pill opens each day: your own word for today and yesterday, then the weekday within a week, then the date, in the person's language and time zone.
- **Delivery states.** Your messages show sending (a clock), sent or delivered (a check), read (an accent check) or failed (a red alert and a **Retry** button that calls your `retry` action).
- **Typing indicator.** Three dots in an incoming bubble between the transcript and the composer, with your label ("Ada is typing") read to screen readers as a live status.
- **Composer.** A multiline field that grows up to about five lines, then scrolls, and a Send button enabled once there is something to send. Send keeps the keyboard up, and the composer stays above the keyboard.
- **Long-press menu.** Reply, Copy and Delete (Delete only on messages marked `deletable`), as the platform's own context menu: a long press on a phone, a right-click on a desktop and on the web. The kit calls your `act` action with the message id and `"reply"`, `"copy"` or `"delete"`. Leave a label empty to hide that item.
- **Replies.** A reply quotes the message it answers above its body. Tapping the quote scrolls to the original when it is loaded. While the person writes a reply, the composer shows the message being answered and a button to cancel.
- **Pictures.** A message can carry a picture by URL (any `https:` URL, or an `assets/` path), drawn at its own aspect ratio before it loads. Tapping it calls your `openImage` action, so you can show a viewer.

### Accessibility

- Day pills are headings, so a screen reader can move day by day.
- Each delivery state is an image named by your word for it ("Read", "Not sent").
- Avatars are decoration, skipped by screen readers.
- The typing indicator is a live status.
- A quote is a button named "author: text".
- A picture is a button named by its description (`imageAlt`), or by your word for a photo.
- The transcript list, the Send button, the field and the menu are named by your strings.
- All text grows with the person's text size, and the kit passes Exact's checks at the largest size without clipping.
- Under reduced motion the typing dots hold still.

### Light and dark, right to left

Colours are platform roles (`AccentColor`, `-exact-fill`, `-exact-secondary-label` and so on), so they follow light and dark mode and your app's `app.forma` accent. Layout uses the start and end sides, never left and right: in Arabic, Hebrew, Persian or Urdu your messages sit on the left and others' on the right, and quote and reply bars sit on the start side.

### Your words

The kit has no words of its own. Every label, menu item and status comes from your `ChatStrings`, usually from your strings tables with `t("…")`, so the kit speaks whatever languages your app does.

## Platform support

| Platform | Status |
| --- | --- |
| Web | Run: the example passes `bun exact.mjs verify` (10 contract tests, light and dark, two widths, the largest text size). |
| Linux | See the 0.1.0 notes in [CHANGELOG.md](./CHANGELOG.md). |
| Android | See the 0.1.0 notes in [CHANGELOG.md](./CHANGELOG.md). |
| iOS | Not run: this machine has no Apple cross SDK, so no iOS build was made for 0.1.0. Nothing in the kit is iOS-specific. |
| macOS | Not run (needs a Mac). Nothing in the kit is macOS-specific. |
| Windows | Not run (needs Windows). Nothing in the kit is Windows-specific. |

The kit has no native code, so the platforms that were not run get the same Contract as the ones that were. Each host still draws its own controls (the context menu, the field, the buttons), so try the example on a platform before you rely on it there.

## Compatibility

| exact-chat | Exact |
| --- | --- |
| 0.1.x | `main` at `82be4bdc` and `9d233ca0` (November 2026) |

Exact has no releases or tags. A later `main` will probably work, but only those two were tested.

## Installation

```sh
bun add exact-chat
```

Then use the components in `app.contract` and the helpers in `app.ts`:

```contract
use ChatThread, ChatMessage, ChatStrings, ChatReplyDraft from "exact-chat"
```

```ts
import { prepareMessages } from 'exact-chat/data';
```

## Usage

A whole conversation in one component. Your data module answers `loadThread` with prepared messages, and your actions handle the writes:

```contract
use ChatThread, ChatMessage, ChatStrings, ChatReplyDraft from "exact-chat"

shape Page
  messages: ChatMessage[]
  hasOlder: bool

shape Ack
  ok: bool

shape Time
  epochAtZero: number
  utcOffset: number
  timeZone: string
  formatLocale: string

fn chatStrings(): ChatStrings = ChatStrings(placeholder=t("placeholder"), send=t("send"), sending=t("sending"), sent=t("sent"), delivered=t("delivered"), read=t("read"), failed=t("failed"), retry=t("retry"), copy=t("copy"), reply=t("reply"), delete=t("delete"), actions=t("actions"), replyingTo=t("replyingTo"), cancelReply=t("cancelReply"), loadingOlder=t("loadingOlder"), image=t("image"), transcript=t("transcript"))

component Chat
  resource time = exactTime() as shape Time
  state limit = 40
  state draft = ""
  resource page = loadThread(limit, time.utcOffset, time.timeZone, time.formatLocale) with time.epochAtZero as shape Page else empty()
  mutation sent as shape Ack refreshes page
  mutation removed as shape Ack refreshes page
  mutation retried as shape Ack refreshes page
  action edit(v: string)
    draft = v
  action post
    send sent = sendMessage(draft.trim(), "", time.epochAtZero + performanceNow())
    draft = ""
  action older
    if page.hasOlder and current(page)
      limit = limit + 40
  action act(id: string, kind: string)
    if kind == "delete"
      send removed = removeMessage(id)
  action retry(id: string)
    send retried = retryMessage(id)
  state viewing = ""
  action openImage(id: string)
    viewing = id
  action cancelReply
    viewing = ""
  view
    main width="100%" height="100%" interactive-widget="resizes-content"
      ChatThread(id="chat", messages=page.messages, strings=chatStrings(), draft=draft, edit=edit, send=post, canSend=(not pending(sent)), reply=ChatReplyDraft(id="", author="", body=""), cancelReply=cancelReply, typing="", hasOlder=page.hasOlder, loadingOlder=(not current(page)), loadOlder=older, act=act, retry=retry, openImage=openImage, showAvatars=true, showAuthors=false)
```

```ts
import type { Answer, Result, Sources } from './app.contract.d.ts';
import { prepareMessages, withStatus, type ChatRecord } from 'exact-chat/data';

export const grants = '';

let records: ChatRecord[] = []; // your server, SQLite, a socket's cache…
const labels = { today: 'Today', yesterday: 'Yesterday', you: 'You', image: 'Photo' };

const sources: Sources = {
  loadThread: ([limit, utcOffset, timeZone, locale, now]): Result<'loadThread'> => ({
    messages: prepareMessages(records.slice(-limit), { me: 'me', now, utcOffset, timeZone, locale, labels }),
    hasOlder: records.length > limit,
  }),
  // Optimistic: shown at once as sending; your server's answer sets sent or failed (withStatus).
  sendMessage: ([body, replyTo, at]): Result<'sendMessage'> => {
    records = [...records, { id: `local-${at}`, at, authorId: 'me', authorName: 'Me', body, status: 'sending', replyTo }];
    return { ok: true };
  },
  removeMessage: ([id]): Result<'removeMessage'> => {
    records = records.filter((r) => r.id !== id);
    return { ok: true };
  },
  retryMessage: ([id]): Result<'retryMessage'> => {
    records = records.map((r) => (r.id === id ? withStatus(r, 'sending') : r));
    return { ok: true };
  },
};
export const answer: Answer = (source, args, store, storage, native) => sources[source](args, store, storage, native);
```

The [example](./example) is the full version: replies, copy with a notice, an offline switch that makes sends fail, a typing friend, a photo viewer, and strings in English and Arabic.

## API

### `ChatThread`

The whole conversation: the transcript, the typing indicator under it, the long-press menu and the composer. It fills its parent (`flex=1`), so put it in a column with a height, such as a screen.

| Prop | Type | What it is |
| --- | --- | --- |
| `id` | `string` | The prefix of every `testId` inside (`chat` gives `chat-list`, `chat-composer`, `chat-send`, `chat-message-<id>`…). |
| `messages` | `ChatMessage[]` | The loaded messages, oldest first. Their `id`s key the list's rows. |
| `strings` | `ChatStrings` | Every word the kit shows or reads aloud. |
| `draft` | `string` | The composer's text. |
| `edit` | `action` | Called with the field's new text on every edit. Store it in `draft`. |
| `send` | `action` | Called when the person presses Send with a non-blank `draft`. Send it, clear `draft` and any reply. |
| `canSend` | `bool` | `false` keeps Send disabled (while a send is out, say). |
| `reply` | `ChatReplyDraft` | The message being answered, shown over the composer. `id` `""` for none. |
| `cancelReply` | `action` | Called when the person closes the reply bar. |
| `typing` | `string` | The typing indicator's label ("Ada is typing"), or `""` to hide it. |
| `hasOlder` | `bool` | More messages exist before the first one. |
| `loadingOlder` | `bool` | A page of older messages is on its way. It shows the loading status and stops more requests. |
| `loadOlder` | `action` | Called when the reader reaches the top while `hasOlder`. Add one page before the first message. |
| `act` | `action` | Called with `(id, kind)` from the long-press menu. `kind` is `"reply"`, `"copy"` or `"delete"`. |
| `retry` | `action` | Called with `(id)` when the person presses Retry on a failed message. |
| `openImage` | `action` | Called with `(id)` when the person taps a message's picture. |
| `showAvatars` | `bool` | Show the other authors' avatars beside their runs. |
| `showAuthors` | `bool` | Show the author's name over the first message of each run (for group chats). |

Element ids inside are fixed (`chat-list`, `chat-menu`, `chat-composer`), because Contract's `scrollIntoView` and `focus` need literal ids. Use one `ChatThread` per screen. Call `focus("chat-composer")` from your own action to focus the field, such as after Reply.

### `ChatMessage`

One row of the transcript. `prepareMessages` builds these, or you can build them yourself.

| Field | Type | What it is |
| --- | --- | --- |
| `id` | `string` | Unique and stable: it keys the row, and the kit hands it back to your actions. |
| `body` | `string` | The text. It can be `""` for a picture alone. |
| `mine` | `bool` | The person's own message. |
| `author` | `string` | The author's name. |
| `avatar` | `string` | The author's picture URL, or `""` for their initials. |
| `initials` | `string` | Shown when there is no avatar. |
| `time` | `string` | The time under the bubble ("14:05"). |
| `day` | `string` | The day pill above the message, or `""` for none. |
| `status` | `string` | Your own messages' state: `"sending"`, `"sent"`, `"delivered"`, `"read"` or `"failed"`. Use `""` for none. |
| `image` | `string` | A picture's URL, or `""` for none. |
| `imageAlt` | `string` | The picture's description for screen readers. |
| `imageRatio` | `number` | The picture's width over its height, so its box is right before it loads. Use `0` for 4:3. |
| `replyId` | `string` | The id of the message this one answers, or `""`. |
| `replyAuthor`, `replyBody` | `string` | What the quote shows. |
| `deletable` | `bool` | The long-press menu offers Delete. |
| `first`, `last` | `bool` | The message starts or ends a run by one author. |

### `ChatReplyDraft`

`id`, `author` and `body` of the message being answered. `replyDraft(messages, id, you, imageLabel)` in `exact-chat/data` makes one. In Contract, build it from your messages: see `replyOf` in the example.

### `ChatStrings`

| Field | Where it shows |
| --- | --- |
| `placeholder` | The composer's placeholder and its accessible name. |
| `send` | The Send button's accessible name. |
| `sending`, `sent`, `delivered`, `read`, `failed` | The accessible names of the delivery states. |
| `retry` | The button under a failed message. |
| `copy`, `reply`, `delete` | The long-press menu's items. Use `""` to hide one. |
| `actions` | The long-press menu's title. |
| `replyingTo` | The reply bar's heading, before the author ("Replying to Ada"). |
| `cancelReply` | The reply bar's close button's accessible name. |
| `loadingOlder` | The status shown while older messages load. |
| `image` | The accessible name of a picture with no `imageAlt`. |
| `transcript` | The message list's accessible name. |

### The pieces

`ChatThread` is built from these. Each is exported, so you can lay out your own thread with them:

| Component | Props |
| --- | --- |
| `ChatBubble` | `message: ChatMessage`, `strings: ChatStrings`, `showAvatar: bool`, `showAuthor: bool`, `menu: string` (the id of a popover menu the long press opens), `aim: action` (called on the long press, before the menu opens), `retry: action`, `jump: action` (the quote's press), `openImage: action`, `testId: string` |
| `ChatQuote` | `author: string`, `body: string`, `mine: bool`, `jump: action`, `testId: string` |
| `ChatDay` | `label: string`, `testId: string` |
| `ChatAvatar` | `src: string` (a URL, or `""` for initials), `initials: string`, `size: number` (points) |
| `ChatTyping` | `label: string`, `testId: string` |
| `ChatComposer` | `id: string`, `draft: string`, `edit: action`, `post: action`, `canSend: bool`, `strings: ChatStrings`, `reply: ChatReplyDraft`, `cancelReply: action` |
| `ChatReplyBar` | `reply: ChatReplyDraft`, `strings: ChatStrings`, `cancel: action`, `testId: string` |

`chatStatusLabel(status, strings)` returns a delivery state's word.

### `exact-chat/data`

Plain functions with no imports and no clock, for `app.ts`. Exact's data code has no clock, so pass `now` in (`time.epochAtZero + performanceNow()` from Contract, or `time.epochAtZero`).

| Function | What it does |
| --- | --- |
| `prepareMessages(records, options)` | Sorts your `ChatRecord`s by time and returns `ChatMessage`s. A record is `{id, at, authorId, authorName?, avatar?, body?, status?, image?, imageAlt?, imageWidth?, imageHeight?, replyTo?, replyPreview?, deletable?}`. Options: `me` (your author id), `now`, `utcOffset` (minutes east of UTC) or `timeZone` (an IANA zone, which also gets past daylight saving time right; `exactTime().timeZone`), `locale` (`exactTime().formatLocale` gives the device's 12- or 24-hour clock), `hour12`, `labels` (`today`, `yesterday`, `you` for your own name in quotes, `image` for a quoted picture with no words), `runGap` (milliseconds, default five minutes) and `deletable` (`"mine"`, the default, `"all"` or `"none"`; a record's own `deletable` wins). A reply to a message that is not loaded quotes `replyPreview` (`{author, body}`). A quote is cut to 140 characters. Bad input throws a `TypeError` that names the record. |
| `replyDraft(messages, id, you?, imageLabel?)` | The `ChatReplyDraft` for a prepared message, or the empty one. |
| `mergeMessages(current, incoming)` | Merges two record lists by id (incoming wins), sorted: for an older page, a live arrival or the server's copy of an optimistic send. |
| `withStatus(record, status)` | A copy of the record with a new status. |
| `dayLabel(at, {now, utcOffset?, timeZone?, locale?, labels?})` | One day pill's words. |
| `dayKey(at, utcOffset?, timeZone?)` | The local day as `YYYY-MM-DD`. |
| `initialsOf(name, locale?)` | Up to two initials ("Ada Lovelace" gives "AL"). |

Types are in `exact-chat/data`'s `index.d.ts` (`ChatRecord`, `ChatMessage`, `PrepareOptions`, `ChatLabels`, `ChatStatus`).

## Patterns

- **Optimistic sends.** Add the record with `status: "sending"` at once, answer the mutation, then set `"sent"` or `"failed"` when your server answers (`withStatus`). Retry sets it back to `"sending"` and sends again.
- **Paging.** Keep a window size (`limit`) in Contract state and grow it in `loadOlder`, as the example does. Or keep a cursor and `mergeMessages` each older page into your records. While the resource is out, pass `loadingOlder=(not current(page))`.
- **Copy.** Contract's `copyText(text)` is a host command: call it in your `act` action with the message's body.
- **Delete.** An irreversible delete should ask first: open an alert (`contract vocab confirm`) from your `act` action, and delete from its button.
- **Live arrivals.** Refresh the resource when a message arrives. The transcript follows the end when the reader is there, and stays put when they are reading back.

## Limits

- Message text follows the screen's direction: an English message in an Arabic app is laid out right to left (punctuation at its left end). Contract has no per-text automatic direction (`dir="auto"`) yet.
- The body keeps line breaks but collapses runs of spaces (`white-space: pre-line`). This avoids text spilling at the largest text sizes. Code blocks with indentation are not shown as written.
- On the web, a reader at the very top gets an older page with their place kept by scrolling to their old first message (the workaround Exact's own chat pattern uses, LLP 1168.000 D2).
- No reactions, attachments other than pictures, link previews, voice notes or read receipts per person in 0.1.0.

## Testing

```sh
bun test test/                        # the data helpers (bun test)
cd example
bun tools/pack-package.mjs            # pack the package into the example after each edit
bun exact.mjs test web                # the contract tests in app.test.contract
bun exact.mjs verify                  # tests, light and dark, two widths, the largest text size
```

## License

MIT © softwhere.uz
