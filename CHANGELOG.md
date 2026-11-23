# Changelog

All notable changes to this package are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package uses
[Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-11-23

### Added

- `ChatThread`: a whole conversation in one component. It has a virtualized transcript that opens at the newest
  message and follows each new one, load-older at the top with the reader's place kept, a typing indicator, a
  long-press menu (Reply, Copy, Delete) and a composer. The app passes the messages and handles every write through
  `send`, `act`, `retry`, `loadOlder`, `openImage` and `cancelReply`.
- The pieces it is made of, each exported: `ChatBubble` (own and other sides, times, delivery states, Retry,
  pictures, quotes), `ChatQuote`, `ChatDay` (a day pill that is a heading), `ChatAvatar` (a picture or initials),
  `ChatTyping`, `ChatComposer` (a field that grows to about five lines, and Send) and `ChatReplyBar`.
- `ChatMessage`, `ChatReplyDraft` and `ChatStrings` records, plus `chatStatusLabel`.
- `exact-chat/data` for `app.ts`: `prepareMessages` (sorting, day pills in the person's language and time zone,
  times in the device's hour cycle, runs by author, initials, reply quotes cut to 140 characters, a delete policy),
  `replyDraft`, `mergeMessages`, `withStatus`, `dayLabel`, `dayKey` and `initialsOf`, with TypeScript types.
- Accessibility: day pills are headings, delivery states are named images, the typing indicator is a live status,
  quotes and pictures are named buttons, and avatars are hidden from screen readers. Text grows to the largest size
  without clipping, and the typing dots hold still under reduced motion.
- Light and dark through platform colour roles. The layout uses start and end sides, so it mirrors right to left.
- An example app with an offline switch, a typing friend, a photo viewer, English and Arabic strings, and 10 contract
  tests. The data helpers have 25 `bun test` tests.

### Verified

- Web: `bun exact.mjs verify` is clean on Exact `main` at `82be4bdc` and `9d233ca0` (10 tests, light and dark, 390
  and 1280 wide, the accessibility tree, the largest text size). On `9d233ca0` the trailing `contract verify` also
  passes; on `82be4bdc` it exits 101 from an SDK compile error in `contract-difftest`.
- iOS, macOS and Windows: not run (no Apple cross SDK on the build machine; no Mac or Windows machine).

### Known issues

- The typing indicator sits under the transcript, not as its last row: any child after a virtualized list's `for`
  stops Exact's web accessibility-tree reader (`TypeError: t.getAttribute is not a function`), Exact's own
  long-lists recipe included.
- Message text follows the screen's direction: Contract has no per-text `dir="auto"` yet.
- The web agent's screenshots of a right-to-left app load shifted by about 110 points, Exact's own chat pattern
  included. In a browser with `dir="rtl"` the kit is laid out correctly.
