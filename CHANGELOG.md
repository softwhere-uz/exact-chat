# Changelog

All notable changes to this package are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package uses
[Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-06

The first npm release. Verified on Exact `f7788c9e6` (2026-12-04), with no change to the package: an iPhone 12
(iOS 27.2.1) sent a message, opened the long-press menu and replied; an API 35 emulator passed 10 of 10 contract
tests with `test android` (2 need a taller screen) and was driven by hand; the web passes `verify` clean (12 tests);
Linux passes 11 of 12 (the one-step list drag is not drivable there). macOS and Windows were not built. The README
has screenshots from each.

### Added (first written 2026-11-25)

- `ChatThread`: a whole conversation in one component. It has a virtualized transcript that opens at the newest
  message and follows each new one, load-older at the top with the reader's place kept, a typing indicator, a
  long-press menu (Reply, Copy, Delete) and a composer. The app passes the messages and handles every write through
  `send`, `act`, `retry`, `loadOlder`, `openImage` and `cancelReply`.
- The pieces it is made of, each exported: `ChatBubble` (own and other sides, times, delivery states, Retry,
  pictures, quotes), `ChatQuote`, `ChatDay` (a day pill that is a heading), `ChatAvatar` (a picture or initials),
  `ChatTyping`, `ChatComposer` (a field that grows to about five lines, and Send) and `ChatReplyBar`.
- `ChatMessage`, `ChatReplyDraft` and `ChatStrings` records, plus `chatStatusLabel`, `chatReplyingText`, `chatTimeText` and `chatDayText`.
- `exact-chat/data` for `app.ts`: `prepareMessages` (sorting, local times and days in the person's time zone,
  the app's own `format` functions, runs by author, initials, reply quotes cut to 140 characters, a delete policy),
  `replyDraft`, `mergeMessages`, `withStatus`, `dayKey` and `initialsOf`, with TypeScript types.
- Times and day pills are written by Contract's `formatTime` and `formatDay`, in the language of the app's strings
  tables on every host, or by the app's own functions. Data code formats no words: its `Intl` has English alone on
  Android, and no `formatToParts` on Apple's engine.
- A page of older messages is asked for only after the thread has opened (Android asked once while opening).
- On Linux, which presents no popover, a button under each message opens the actions in a dialog.
- Accessibility: day pills are headings, delivery states are named images, the typing indicator is a live status,
  quotes and pictures are named buttons, and avatars are hidden from screen readers. Text grows to the largest size
  without clipping, and the typing dots hold still under reduced motion.
- Light and dark through platform colour roles. The layout uses start and end sides, so it mirrors right to left.
- An example app with an offline switch, a typing friend, a photo viewer, English and Arabic strings, and 12 contract
  tests. The data helpers have 27 `bun test` tests.

### Verified

On Exact `main` at `82be4bdc`:

- Data helpers: 27 of 27 unit tests, one of them on an engine with no `formatToParts` and English alone.
- Web: `bun exact.mjs verify` is clean (12 tests, light and dark, 390 and 1280 wide, the accessibility tree, the
  largest text size). The trailing `contract verify` exits 101 from an SDK compile error in `contract-difftest`.
- Android: API 35 emulator (x86_64), 10 of 10 tests, 2 skipped (they need a 3000-point screen).
- Linux: headless, 8 of 12 tests plus the 3 in `example/tools/linux.test.contract`. The four that fail need a right
  click or a fling, which the Linux agent cannot drive.
- iOS: compiled for the simulator on Linux, not run. macOS and Windows: not run.

### Known issues

- The typing indicator sits under the transcript, not as its last row: any child after a virtualized list's `for`
  stops Exact's web accessibility-tree reader (`TypeError: t.getAttribute is not a function`), Exact's own
  long-lists recipe included.
- The message menu cannot be reached with the keyboard alone on the web (macOS and Windows use the same menu and were not tried).
- Linux draws PNG and SVG pictures only.
- Message text follows the screen's direction: Contract has no per-text `dir="auto"` yet.
- The web agent's screenshots of a right-to-left app load shifted by about 110 points, Exact's own chat pattern
  included. In a browser with `dir="rtl"` the kit is laid out correctly.
