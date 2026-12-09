# Release checklist

## Prepare the repository

- [ ] Review the source, licence, README, privacy notes and [changelog](../CHANGELOG.md).
- [ ] Confirm the README logo, screenshot and **Install Purplify** link render
      correctly on the repository page.
- [ ] Confirm the repository owner/name and set its description and topics in GitHub.
- [ ] Enable private vulnerability reporting if available.
- [ ] Enable branch protection/rules requiring CI when appropriate.

For each release, update `extension/manifest.json` and `package.json`,
refresh the lockfile with `npm install --package-lock-only --ignore-scripts`,
and add a new changelog entry. Keep published tags immutable. Changes to
unpacked extension identity can affect users' stored settings.

## Validate

Run these commands from the repository root. For source development, load
`extension/` in Chrome; the root itself is not installable.

```sh
npm run check
npm test
npm ci
npx playwright install chromium
npm run test:ui
npm run package
```

Inspect screenshots under `test-results/`. The package command validates sources,
runs unit tests, and creates `dist/purplify-<version>.zip` plus its SHA-256 sidecar.
The archive contains one `purplify/` folder with extension runtime assets and user
documentation. It excludes tests, tooling, development dependencies and GitHub files.
The source `extension/` path is flattened in the ZIP: load the extracted
`purplify/` folder, not an additional `extension/` subfolder.

Repeat packaging with the same toolchain to verify the checksum is stable. CI
builds on Linux and Windows. Python/zlib differences can produce different compressed
bytes across toolchains; compare using the checksum from the actual release build.

## Repeatable live Twitch smoke test

After building the ZIP, run `npm run test:live`. This uses installed Google
Chrome by default. Set `CHROME_EXECUTABLE` to use a different Chrome executable.
It verifies the ZIP checksum, extracts the build and loads it in a temporary
signed-out profile. The check adds and removes a streamer through the popup,
checks that two card-menu hides stack and Undo restores only the selected
streamer, confirms that expiry leaves a streamer hidden, and
verifies that the hidden offline preview remains paused after a replay attempt
and reload, and checks that the banner stays hidden across the offline channel
tabs. It also checks live playback plus left chat in theatre mode during
collapse, reopen and resize.

If Twitch omits the card options when signed out, the Undo check supplies
test menus on two real directory cards. The result identifies this fallback.
Use the manual check below to exercise Twitch's signed-in native menu.

The offline check uses Twitch's `aws` channel by default. If AWS is live or
has no featured preview, set `TWITCH_OFFLINE_CHANNEL` to another offline
channel with a featured broadcast or trailer. The live check tries channels
from Twitch's live directory. Set `TWITCH_LIVE_CHANNEL` to test a specific live
channel instead. Use channel usernames for both settings.

A full pass exits with code 0. A failed behaviour check or unfamiliar Twitch
layout exits with code 1. For example, an offline page with recent broadcasts
but an unrecognised preview player reports a layout failure. If Twitch is
unreachable or has no usable playback to check, the affected test reports
`SKIP`. A run with skips and no failures exits with code 2. This check runs
separately from fixture-based CI.

## Manual browser checks

- [ ] Load the generated archive from a fresh permanent folder in a clean Chrome profile.
- [ ] Verify default settings and every toggle can be applied and undone.
- [ ] Test live channel, offline Home and category pages; navigate between them
      through Twitch and through back/forward history.
- [ ] Check sidebar/chat on both sides, collapsed panels, resize and theatre mode.
- [ ] Check hidden counts, cards, menus and preview audio.
- [ ] Hide a streamer on category Videos and discovery Clips. Verify the grids
      fill the gaps and the cards return when the streamer is unhidden. On the
      broadcaster's own Videos and Clips tabs and offline Home shelves, verify
      the cards stay visible while the broadcaster is hidden.
- [ ] On a live collaboration, toggle the current stream and sidebar viewer
      counts independently. Verify the per-channel counts and their red dots
      in the stream and sidebar popovers follow their respective settings.
- [ ] On signed-in Twitch, open a stream card's menu and hide the streamer.
      Confirm the menu closes and the grid fills the gap. Hide two streamers
      in quick succession and confirm their Undo toasts stack. Undo one hide
      and confirm only that streamer returns. Let the other toast expire
      and use the popup to restore that streamer.
- [ ] On signed-in Twitch Following, hide the first two live streamers and
      verify the remaining cards move left. Unhide them and verify their order.
- [ ] On a live channel that offers a bonus, verify the bonus stays available
      with **Auto-claim bonus Channel Points** off. Enable the setting and check
      Twitch credits the bonus. Disable any competing auto-claim extensions
      during the check and restore them afterwards.
- [ ] Pin Purplify in Chrome. Click its toolbar icon and confirm the popup opens
      and shows the matching icon in its header.
- [ ] Check homepage links, modified clicks, mini-player and keyboard reordering.
- [ ] Export/import real settings, cancel an import and reject an invalid file.
- [ ] Check keyboard focus, long text, scrolling and enlarged display settings.
- [ ] Record Chrome version, test date and any unsupported layouts in release notes.

Record which manual and automated checks were completed in the
[validation record](VALIDATION.md) so users can see the scope of testing.

## Publish on GitHub

1. Push the reviewed source commit to GitHub. Keep `node_modules/`, `dist/` and
   private backups out of the source history.
2. Confirm the **CI** workflow passes. A downloaded CI artifact is a test build,
   not automatically a published release.
3. Create the matching `v<version>` tag at the commit used to build the ZIP.
4. Open GitHub Releases and draft a release from that tag. Use its changelog
   entry and link to the installation and validation notes.
5. Attach the generated ZIP and matching `.sha256` file. Download/extract the
   attached ZIP once to confirm it loads, then publish when ready.

The workflow builds and uploads test artifacts. It does not publish releases or
request repository write permission. Publication remains an explicit maintainer step.
