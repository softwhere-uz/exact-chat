# exact-chat

A chat UI kit for [Expo Exact](https://github.com/expo/exact), written in Contract alone: lists, boxes, text and images, with no native code. Every Exact host draws it the same way.

[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

It talks to no server. Your app passes the messages and handles every write (send, retry, delete, load older), so it works with any backend: your REST API, a WebSocket, SQLite, Convex, Snapback or a pretend friend in `app.ts`, as in the example.

The package has:

- **Components:** `ChatThread` (the whole conversation) and the pieces it is made of, for your own layouts: `ChatBubble`, `ChatQuote`, `ChatDay`, `ChatAvatar`, `ChatTyping`, `ChatComposer` and `ChatReplyBar`.
- **Records:** `ChatMessage`, `ChatReplyDraft` and `ChatStrings`.
- **Data helpers** for `app.ts`, in `exact-chat/data`: `prepareMessages` turns your records into `ChatMessage`s (local times, where days begin, runs by one author, initials, reply quotes, who may delete what), plus `replyDraft`, `mergeMessages`, `withStatus`, `dayKey` and `initialsOf`.

## Features

- **Transcript.** A virtualized list that opens at the newest message and follows each new one, so thousands of messages scroll smoothly. Your own new message brings the transcript back to the end (when it arrives as `"sending"`).
- **Load older.** Reaching the top asks your `loadOlder` action for one page. The older messages land above the reader's place, which is kept, and a small "loading earlier messages" status shows meanwhile.
- **Bubbles.** Your messages sit at the end side in the accent colour; others' at the start side on a neutral fill. Each shows its time under it. Line breaks are kept and long words and links wrap.
- **Runs and avatars.** Messages by one author within five minutes form a run: the avatar (a picture by URL, or initials) shows beside the last one, and the author's name over the first (for group chats, with `showAuthors`).
- **Day separators.** A pill opens each day: today, yesterday, then the weekday within a week, then the date, in the person's time zone and the language of your strings tables. See [Times and days](#times-and-days) to write them yourself.
- **Delivery states.** Your messages show sending (a clock), sent or delivered (a check), read (an accent check) or failed (a red alert and a **Retry** button that calls your `retry` action).
- **Typing indicator.** Three dots in an incoming bubble between the transcript and the composer, with your label ("Ada is typing") read to screen readers as a live status.
- **Composer.** A multiline field that grows up to about five lines, then scrolls, and a Send button enabled once there is something to send. Send keeps the keyboard up, and the composer stays above the keyboard.
- **Long-press menu.** Reply, Copy and Delete (Delete only on messages marked `deletable`), as the platform's own context menu: a long press on a phone, a right-click on a desktop and on the web (on Linux, a button that opens a dialog). The kit calls your `act` action with the message id and `"reply"`, `"copy"` or `"delete"`. Leave a label empty to hide that item.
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

### Times and days

Exact's data code has English alone in `Intl` on Android, and no `formatToParts` on Apple, so the kit never formats a word there. Contract writes the time under a bubble (`formatTime`) and the day pill (`formatDay`, `"section"`): the compiler bakes in the locale of each of your `strings/` tables, so they read right on every host, with the person's 12- or 24-hour choice where the host tells it.

To write them yourself, pass your own functions to `prepareMessages`. Each gets the message's local calendar fields, so it needs no `Intl`:

```ts
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
prepareMessages(records, {
  me: 'me', now, timeZone,
  format: {
    time: ({ hour, minute }) => `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    day: ({ daysAgo, day, month }) => (daysAgo === 0 ? 'Bugun' : `${day}-${MONTHS[month - 1]}`),
  },
});
```

A function that returns `""` leaves that label to `labels.today` and `labels.yesterday` when set, then to Contract.

### Your words

Apart from times and days, the kit has no words of its own. Every other label, menu item and status comes from your `ChatStrings`, usually from your strings tables with `t("…")`, so the kit speaks whatever languages your app does.

## Platform support

What was run for 0.1.0, with the example on Exact `f7788c9e6` (`expo/exact` main, 2026-12-04):

| Platform | Status |
| --- | --- |
| iOS | **Run on an iPhone 12 (iOS 27.2.1)**, a development build made on Linux, driven through XCUITest: a message typed with the keyboard and sent (sending, then sent, then Ada's answer), a long press opened the context menu, and Reply put the quote bar over the composer. |
| Android | **Run on an API 35 emulator (x86_64)**: `bun exact.mjs test android` passes 10 of 10 contract tests (the two day-pill tests need a 3000-point-tall screen and are skipped there). By hand: a message sent, the long-press menu, Reply. |
| Web | `bun exact.mjs verify` clean: 12 contract tests, light and dark, two widths, the accessibility tree, the largest text size and `contract verify` (0 findings). |
| Linux | Run headless: 11 of 12 contract tests. "Scrolling back loads older messages" drags the list in one step, which the Linux agent cannot drive ("no contact is down"); the same scroll passes on Android and the web. See [Linux](#linux). |
| macOS, Windows | Not built, not run. |

| iPhone: sent | iPhone: the menu | Android: the menu | Android: replying |
| --- | --- | --- | --- |
| <img src="docs/screenshots/ios-sent.png" width="200"> | <img src="docs/screenshots/ios-menu.png" width="200"> | <img src="docs/screenshots/android-menu.png" width="200"> | <img src="docs/screenshots/android-reply.png" width="200"> |

| Web | Linux (headless) |
| --- | --- |
| <img src="docs/screenshots/web.png" width="200"> | <img src="docs/screenshots/linux.png" width="200"> |

### Linux

Exact's Linux host presents no popover, so there a small button beside each message's time (named by `strings.actions`) opens the same Reply, Copy and Delete in a modal dialog. Its pictures are PNG and SVG only: a JPEG, GIF or WebP stays an empty box. Both are the host's limits (last checked on Exact `f7788c9e6`).

The kit has no native code, so the platforms that were not run get the same Contract as the ones that were. Each host still draws its own controls (the context menu, the field, the buttons), so try the example on a platform before you rely on it there.

## Compatibility

| exact-chat | Exact |
| --- | --- |
| 0.1.x | `main` at `f7788c9e6` (December 2026). Written on `82be4bdc`; the move needed no change to the package. |

Exact has no releases or tags, so the package names the commit it was tested on.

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

fn chatStrings(): ChatStrings = ChatStrings(placeholder=t("placeholder"), send=t("send"), sending=t("sending"), sent=t("sent"), delivered=t("delivered"), read=t("read"), failed=t("failed"), retry=t("retry"), copy=t("copy"), reply=t("reply"), delete=t("delete"), actions=t("actions"), replyingTo=t("replyingTo"), cancelReply=t("cancelReply"), loadingOlder=t("loadingOlder"), image=t("image"), transcript=t("transcript"))
fn textOf(ms: ChatMessage[], id: string): string = ms.filter(m => m.id == id).map(m => m.body).join("")
fn authorOf(ms: ChatMessage[], id: string): string = ms.filter(m => m.id == id).map(m => (m.mine ? t("you") : m.author)).join("")

component Chat
  resource time = exactTime() as shape Time
  state limit = 40
  state draft = ""
  state replyId = ""
  state viewing = ""
  resource page = loadThread(limit, time.utcOffset, time.timeZone, t("you"), t("image")) with time.epochAtZero as shape Page else empty()
  mutation sent as shape Ack refreshes page
  mutation removed as shape Ack refreshes page
  mutation retried as shape Ack refreshes page
  action edit(v: string)
    draft = v
  action post
    send sent = sendMessage(draft.trim(), replyId, time.epochAtZero + performanceNow())
    draft = ""
    replyId = ""
  action older
    if page.hasOlder and current(page)
      limit = limit + 40
  action act(id: string, kind: string)
    if kind == "copy"
      copyText(textOf(page.messages, id))
    if kind == "reply"
      replyId = id
      focus("chat-composer")
    if kind == "delete"
      send removed = removeMessage(id)
  action retry(id: string)
    send retried = retryMessage(id)
  action openImage(id: string)
    viewing = id
  action cancelReply
    replyId = ""
  view
    main width="100%" height="100%" interactive-widget="resizes-content"
      ChatThread(id="chat", messages=page.messages, strings=chatStrings(), draft=draft, edit=edit, send=post, canSend=(not pending(sent)), reply=ChatReplyDraft(id=replyId, author=authorOf(page.messages, replyId), body=textOf(page.messages, replyId)), cancelReply=cancelReply, typing="", hasOlder=page.hasOlder, loadingOlder=(not current(page)), loadOlder=older, act=act, retry=retry, openImage=openImage, showAvatars=true, showAuthors=false)
```

```ts
import type { Answer, Result, Sources } from './app.contract.d.ts';
import { prepareMessages, withStatus, type ChatRecord } from 'exact-chat/data';

export const grants = '';

let records: ChatRecord[] = []; // your server, SQLite, a socket's cache…

const sources: Sources = {
  loadThread: ([limit, utcOffset, timeZone, you, image, now]): Result<'loadThread'> => ({
    messages: prepareMessages(records.slice(-limit), { me: 'me', now, utcOffset, timeZone, labels: { you, image } }),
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

Element ids inside are fixed (`chat-list`, `chat-menu`, `chat-sheet`, `chat-composer`), because Contract's `scrollIntoView` and `focus` need literal ids. Use one `ChatThread` per screen. Call `focus("chat-composer")` from your own action to focus the field, such as after Reply.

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
| `wall` | `number` | The message's local wall time, in milliseconds as if it were UTC. |
| `wallNow` | `number` | The same for now (Today and Yesterday). |
| `time` | `string` | Your own words for the time under the bubble, or `""` for Contract's `formatTime` of `wall`. |
| `newDay` | `bool` | A day pill opens above the message. |
| `day` | `string` | Your own words for the pill, or `""` for Contract's `formatDay` of `wall`. |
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
| `replyingTo` | The reply bar's heading, before the author ("Replying to Ada"). Write `%s` where the name belongs when it is not last ("In reply to %s:"). |
| `cancelReply` | The reply bar's close button's accessible name. |
| `loadingOlder` | The status shown while older messages load. |
| `image` | The accessible name of a picture with no `imageAlt`. |
| `transcript` | The message list's accessible name. |

### The pieces

`ChatThread` is built from these. Each is exported, so you can lay out your own thread with them:

| Component | Props |
| --- | --- |
| `ChatBubble` | `message: ChatMessage`, `strings: ChatStrings`, `showAvatar: bool`, `showAuthor: bool`, `menu: string` (the id of a popover menu the long press opens), `aim: action` (called on the long press, before the menu opens), `moreButton: bool` (a button under the bubble that calls `aim` too, for hosts with no context menu), `retry: action`, `jump: action` (the quote's press), `openImage: action`, `testId: string` |
| `ChatQuote` | `author: string`, `body: string`, `mine: bool`, `jump: action`, `testId: string` |
| `ChatDay` | `label: string`, `testId: string` |
| `ChatAvatar` | `src: string` (a URL, or `""` for initials), `initials: string`, `size: number` (points) |
| `ChatTyping` | `label: string`, `testId: string` |
| `ChatComposer` | `id: string`, `draft: string`, `edit: action`, `post: action`, `canSend: bool`, `strings: ChatStrings`, `reply: ChatReplyDraft`, `cancelReply: action` |
| `ChatReplyBar` | `reply: ChatReplyDraft`, `strings: ChatStrings`, `cancel: action`, `testId: string` |

`chatStatusLabel(status, strings)` returns a delivery state's word. `chatReplyingText(label, author)` returns the reply bar's heading. `chatTimeText(message)` and `chatDayText(message)` return the words under a bubble and in a day pill.

### `exact-chat/data`

Plain functions with no imports and no clock, for `app.ts`. Exact's data code has no clock, so pass `now` in (`time.epochAtZero + performanceNow()` from Contract, or `time.epochAtZero`).

| Function | What it does |
| --- | --- |
| `prepareMessages(records, options)` | Sorts your `ChatRecord`s by time and returns `ChatMessage`s. A record is `{id, at, authorId, authorName?, initials?, avatar?, body?, status?, image?, imageAlt?, imageWidth?, imageHeight?, replyTo?, replyPreview?, deletable?}`. Options: `me` (your author id), `now`, `utcOffset` (minutes east of UTC) or `timeZone` (an IANA zone, which also gets past daylight saving time right; `exactTime().timeZone`), `locale` (for upper-casing initials; `initials` on a record wins), `format` (`{time?, day?}`, your own formatters, each given `{at, year, month, day, weekday, hour, minute, daysAgo, sameYear}`; `month` is 1 to 12, `weekday` 0 Sunday to 6), `labels` (`today` and `yesterday` for day pills, `you` for your own name in quotes, `image` for a quoted picture with no words), `runGap` (milliseconds, default five minutes) and `deletable` (`"mine"`, the default, `"all"` or `"none"`; a record's own `deletable` wins). A reply to a message that is not loaded quotes `replyPreview` (`{author, body}`). A quote is cut to 140 characters. Bad input throws a `TypeError` that names the record. |
| `replyDraft(messages, id, you?, imageLabel?)` | The `ChatReplyDraft` for a prepared message, or the empty one. |
| `mergeMessages(current, incoming)` | Merges two record lists by id (incoming wins), sorted: for an older page, a live arrival or the server's copy of an optimistic send. |
| `withStatus(record, status)` | A copy of the record with a new status. |
| `dayKey(at, utcOffset?, timeZone?)` | The local day as `YYYY-MM-DD`. |
| `initialsOf(name, locale?)` | Up to two initials ("Ada Lovelace" gives "AL"). |

Types are in `exact-chat/data`'s `index.d.ts` (`ChatRecord`, `ChatMessage`, `PrepareOptions`, `ChatFormat`, `ChatDateFields`, `ChatLabels`, `ChatStatus`).

## Patterns

- **Optimistic sends.** Add the record with `status: "sending"` at once, answer the mutation, then set `"sent"` or `"failed"` when your server answers (`withStatus`). Retry sets it back to `"sending"` and sends again.
- **Paging.** Keep a window size (`limit`) in Contract state and grow it in `loadOlder`, as the example does. Or keep a cursor and `mergeMessages` each older page into your records. While the resource is out, pass `loadingOlder=(not current(page))`.
- **Copy.** Contract's `copyText(text)` is a host command: call it in your `act` action with the message's body.
- **Delete.** An irreversible delete should ask first: open an alert (`contract vocab confirm`) from your `act` action, and delete from its button.
- **Live arrivals.** Refresh the resource when a message arrives. The transcript follows the end when the reader is there, and stays put when they are reading back.

## Limits

- An IANA `timeZone` is read through the engine's `Intl` (numbers only, in en-US). Without one, `utcOffset` is used for every message, so times on the other side of a daylight saving change are an hour off.
- `now` decides Today and Yesterday: pass a fresh one when the app returns or refreshes, or a thread left open past midnight keeps yesterday's words.
- Message text follows the screen's direction: an English message in an Arabic app is laid out right to left (punctuation at its left end). Contract has no per-text automatic direction (`dir="auto"`) yet.
- The body keeps line breaks but collapses runs of spaces (`white-space: pre-line`). This avoids text spilling at the largest text sizes. Code blocks with indentation are not shown as written.
- On the web, a reader at the very top gets an older page with their place kept by scrolling to their old first message (the workaround Exact's own chat pattern uses, LLP 1168.000 D2).
- The message menu opens with a right click or a long press, and a bubble takes no keyboard focus, so on the web a person using the keyboard alone cannot reach Reply, Copy and Delete (macOS and Windows use the same menu and were not tried). A button under each message reaches them on Linux; a custom thread can ask for it with `ChatBubble`'s `moreButton`.
- No reactions, attachments other than pictures, link previews, voice notes or read receipts per person in 0.1.0.

## Testing

```sh
bun test test/                        # the data helpers (bun test)
cd example
bun tools/pack-package.mjs            # pack the package into the example after each edit
bun exact.mjs test web                # the contract tests in app.test.contract
bun exact.mjs test linux tools/linux.test.contract   # the menu on Linux
bun exact.mjs verify                  # tests, light and dark, two widths, the largest text size
```

## License

MIT © softwhere.uz. No third-party code or data is included; the example's two pictures are plain drawings made for it.
