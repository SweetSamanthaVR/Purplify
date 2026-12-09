# Changelog

## 1.1.2

- Hidden-streamer filtering and grid reflow apply on category Videos and
  discovery Clips. Videos and clips stay visible on individual channel tabs,
  and recent broadcasts stay visible on offline channel Home pages.
- Hide collaboration viewer counts and their red dots in the current stream
  and sidebar popovers when their respective viewer-count filters are enabled.

## 1.1.1

- Fixed hidden streamers' videos appearing in category and channel video grids,
  offline channel Home shelves and video search results. The remaining videos
  fill the gaps and hidden videos return when the streamer is unhidden.

## 1.1.0

- Added **Auto-claim bonus Channel Points** under **Stream chat**. The option
  starts off. When enabled, Purplify claims the bonus Twitch offers while you
  watch.
- Fixed gaps on **Following** when streamers are hidden. The remaining live
  cards move left to fill the empty slots, and unhidden cards return to their
  original positions.
- Fixed hidden streamers appearing in Twitch’s **portrait Clips** grid.
  Their clips are removed from the grid and the remaining clips fill the gaps.

## 1.0.0

First public release of Purplify for Chrome.

- **Viewer and view counts** can be hidden independently across streams,
  the sidebar, Browse, videos, clips and recaps. Count filters start off
  and can be enabled individually or together.
- **Sidebar and chat** can be moved independently on supported desktop layouts.
  Choose which sidebar sections to show and hide the Recent Recaps shelf or
  Ad-Free promotion separately.
- **Hidden streamers** can be added in settings or from supported card menus.
  Recognised directory and Clips grids close the gaps left by hidden cards.
  Each card-menu hide has a five-second Undo notification that stacks with
  other recent hides.
  Longer hidden lists support search and removal by username.
- **Offline channel banners** can be hidden on Home, About, Clips, Videos and
  Schedule. Purplify pauses featured broadcasts and channel trailers while
  the banner is hidden and lets Twitch take over when the channel goes live.
- **Custom homepage** shows category shortcuts in your chosen order and keeps
  Twitch’s mini-player on supported layouts. Add shortcuts in settings or from
  supported category pages, then reorder with buttons or drag and drop.
- **Local settings and backups** keep preferences in Chrome with JSON export and
  import. Both operations use the same 16 MiB limit, and settings are portable
  between profiles using a backup.

See [Compatibility and limits](README.md#compatibility-and-limits) for supported
layouts and [Validation](docs/VALIDATION.md) for release test coverage.
