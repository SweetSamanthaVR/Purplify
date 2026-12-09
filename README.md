# <img src="docs/images/logo.png" width="40" height="40" alt=""> Purplify

Customise Twitch on desktop. Hide viewer counts and recommendations, position
the sidebar and chat, and keep your favourite categories on a personal homepage.
Purplify is a Chrome extension that keeps your settings in your browser.

[**Install Purplify**](#install) · [What you can change](#what-you-can-change)

**Licence** [MIT](LICENSE) · **Chrome install minimum** 105

## Install

For live Twitch, use one of the two latest versions of Chrome. These are the
versions Twitch officially supports. [Twitch’s supported browsers](https://help.twitch.tv/s/article/supported-browsers?language=en_US)

1. Open the [latest Purplify release](https://github.com/SweetSamanthaVR/Purplify/releases/latest).
   Under **Assets**, download `purplify-<version>.zip`.
2. Extract the ZIP into a folder you plan to keep.
3. Open `chrome://extensions` in Chrome and turn on **Developer mode**.
4. Select **Load unpacked**, then choose the extracted `purplify` folder
   containing `manifest.json`.
5. Pin Purplify from Chrome’s extensions menu for quick access to its settings.
   Refresh any Twitch tabs you already had open.

Chrome loads Purplify from the extracted folder. Keep the folder in place while
the extension is installed.

For older versions, see [All releases](https://github.com/SweetSamanthaVR/Purplify/releases).

### Update an existing installation

Export a settings backup first. Replace the extension files **inside the same
folder**, choose **Reload** on Purplify’s card in `chrome://extensions`, then
refresh open Twitch tabs. Keeping the same folder helps preserve local settings.
Import your backup if needed.

### Install from source

Clone or download the source, then choose its **`extension/` folder** in
Chrome’s **Load unpacked** dialog. If you switch from a development build to
the release ZIP, use the backup controls to move your settings between them.

## What you can change

- **Counts:** hide stream viewers, sidebar viewers, category totals, stream-card
  viewers, and video, clip and recap views independently of other count groups.
  The current-stream and sidebar controls also hide the collaboration counts
  in their respective popovers.
- **Browse pages:** optionally hide the Recent Recaps carousel on category pages.
- **Navigation:** choose left or right navigation; hide Stories, Live Channels,
  Recommended Categories, Viewers Also Watch, and Save your Streak.
- **Chat:** position Twitch's existing chat on either side of supported players.
  Turn on **Auto-claim bonus Channel Points** under **Stream chat** in the popup
  to collect the bonus Twitch offers while you watch. This setting starts off.
- **Channel pages:** optionally hide the offline banner on Home, About, Clips,
  Videos and Schedule. Hidden previews are paused and live playback takes over
  when a channel goes live.
- **Streamers:** hide selected streamer cards in supported sidebars and listings.
  On supported Following and Browse grids, including category Videos and
  discovery Clips, remaining cards fill the gaps and unhidden cards return to
  their original positions. Individual channel pages keep their own videos and
  clips visible. Filtering also applies to supported video search results.
  Add names manually or through supported stream-card menus. Each card-menu hide
  shows an **Undo** button in the top-right corner for five seconds. Rapid hides
  stack their own messages.
  Lists longer than five entries include a username search; searching preserves
  saved order and lets you remove matching names directly.
- **Homepage:** replace the native homepage with ordered category shortcuts.
  Add categories in the popup or from recognised category headers; reorder them
  with arrows or desktop drag and drop. Fresh lists include Just Chatting and
  Software and Game Development.
- **Backups:** export and import native Purplify JSON settings, including list order.

Viewer and view counts stay visible on a fresh install. Turn on
**Hide all viewer/view counts** or enable individual filters in the popup.
The other hiding options and homepage replacement also start off.

![Full Purplify settings popup on a fresh install, from viewer and view counts through settings backup](docs/images/popup.png)

## Privacy and backups

Purplify requests only `storage` and runs on `https://www.twitch.tv/*`. It has no
analytics, remote scripts, Twitch API calls, GraphQL calls, account sign-in or
background scraping. Read [Privacy](PRIVACY.md) for details.

Use **Export settings** before moving to another browser profile. **Import
settings** validates a `purplify-settings` schema-version-1 backup and asks before
replacing current settings. Earlier Purplify backups remain supported. Backups
made before 1.1.0 restore with bonus auto-claim off. Purplify preserves category
order and puts newly hidden streamers first.

Old Sweet's Twitch Customiser backups are a different format. A legacy converter
is **not included** in this repository or release ZIP. Do not uninstall the old
extension until you have kept its backup and checked your migration separately.

## Compatibility and limits

- Local browser tests covered Chromium 105 and Chrome 158 on Windows. Live
  Twitch testing used Chrome 158. See the [validation record](docs/VALIDATION.md)
  for the layouts tested.
- Selectors target Twitch's English desktop markup. Twitch updates can require
  maintenance, especially for chat positioning and stream-card menus.
- Unsupported layouts retain native positioning. Category header shortcuts only
  appear when the visible title maps to the route and a native action is present;
  other categories can be added manually.
- Filtering hides cards locally; it does not block users on Twitch. Direct visits
  to their channels still work.
- Following, directory and Clips filtering target recognised cards. Use the
  popup to hide a streamer when their card menu does not offer the shortcut.
- Homepage categories are shortcuts, not live stream shelves. Twitch controls
  its native mini-player; preserving it depends on the current layout.
- Simultaneous list edits across tabs are not transactional and can require a retry.
- Backups have the same 16 MiB limit on export and import. Purplify reports an
  error instead of downloading a file that exceeds its import limit.
- Other Twitch customisation extensions may change the same parts of the page.
  Disable them temporarily when diagnosing an unexpected layout.

## For contributors

The extension loads directly from `extension/`: no bundler or runtime dependencies.
Development tools and documentation stay at the repository level.

```text
extension/
  manifest.json           Extension entry point and permissions
  popup.html / .css / .js  Settings interface
  content.css / .js        Twitch presentation and layout changes
  page-navigation.js      Packaged, same-origin page navigation bridge
  icons/                  Extension icons
tests/                    Unit tests, browser feature tests and live Twitch smoke tests
scripts/                  Validation and release packaging
docs/                     Architecture, validation and release checklist
.github/                  CI and issue/PR templates
dist/                     Generated release ZIP and checksum (ignored by Git)
```

### Run the tests

Clone or download the source and open a terminal in the folder that contains
`package.json`. Install Node.js 22 or later. The automated tests use temporary
browser profiles, so you can run them without installing Purplify in your usual
Chrome profile or signing in to Twitch.

Start with the quick checks for the manifest, package files and four unit
regressions.

```sh
npm run check
npm test
```

For the full browser suite, install the project dependencies and Playwright's
Chromium once, then run the tests.

```sh
npm ci
npx playwright install chromium
npm run test:ui
```

The browser suite uses local test pages. It covers count filters, sidebar and
chat placement, bonus auto-claim, recap and offline banner filters, top
navigation, the hidden streamer list and card menu, grid reflow, homepage
shortcuts and editing, and settings backups. Each test reports its name. Look
in `test-results/` for popup and homepage screenshots. To rerun just one area,
match part of its test name.

```sh
node --test --test-name-pattern=homepage tests/browser/*.test.cjs
```

For a check against the current Twitch site, install Python 3.10 or later and
Google Chrome, then build and test the release ZIP.

```sh
npm run package
npm run test:live
```

The live check covers hiding and restoring directory cards, stacking and using
Undo notifications, keeping an offline VOD paused and fitting left chat beside
the theatre player. A skip means Twitch
didn't supply a usable test case. A failure can mean Twitch changed a layout or
Purplify behaved unexpectedly. The release checklist explains the results,
alternate channel settings and the manual checks for the pinned Chrome popup
and Twitch's signed-in card menu, Following grid and Channel Points bonus.
[Release checklist](docs/RELEASING.md)

See [Contributing](CONTRIBUTING.md), [Architecture](docs/ARCHITECTURE.md)
and the [release checklist](docs/RELEASING.md).
The [validation record](docs/VALIDATION.md)
lists the checks completed for this release and their scope.

## Licence and affiliation

Copyright © 2026 SweetSamanthaVR. Released under the [MIT Licence](LICENSE).
Purplify is not affiliated with or endorsed by Twitch Interactive, Inc.
