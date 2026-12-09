# Purplify validation

## Purplify 1.1.2

Checked on 9 December 2026 on Windows with Chrome 158.0.8127.108 and
Playwright 1.65.2. The live checks used the release ZIP in temporary,
signed-out Chrome profiles.

| Check | Result |
| --- | --- |
| Package validation and unit regressions | All integrity checks and 4 unit tests passed |
| Local browser suite | 47 passed, including discovery grid reflow, navigation to channel tabs, and independent collaboration count filters |
| Live Twitch release checks | 7 passed. Category Videos and discovery Clips hid and restored cards. Individual channel Videos, Clips, and offline Home kept their cards visible. Both collaboration popovers hid and restored viewer counts and their red dots |
| Standard live Twitch smoke suite | 4 passed, covering directory filtering, stacked Undo, offline preview audio and tabs, and playback with left chat in theatre mode |

The signed-out Undo check used test menus on real directory cards.

## Purplify 1.1.1

Checked on 9 December 2026 on Windows with installed Google Chrome and
Playwright 1.65.2.

- Browser fixtures cover category and channel Videos, offline channel Home
  and video search. They verify hiding, restoration, grid reflow, recycled cards
  and newly inserted videos. The regression cases also protect ambiguous cards
  and cards with missing broadcasters.
- Live Twitch verification in disposable Chrome profiles covered multiple
  categories, channel Videos, offline channel Home and search. Hidden videos
  stayed hidden after reload and returned when unhidden.

## Purplify 1.1.0

Checked on 8 December 2026 on Windows with Playwright 1.65.2 and Chrome
158.0.8127.108.

| Check | Result |
| --- | --- |
| Package validation and unit regressions | All integrity checks and 4 unit tests passed |
| Local browser suite | 44 passed, including portrait Clips filtering and reflow, Following reflow, bonus auto-claim and settings backup compatibility |
| Live Twitch smoke suite | 4 passed in a temporary signed-out Chrome profile with the packaged extension. The Undo check used test menus |
| Signed-in Following Overview | Hiding two streamers moved the remaining cards left. Unhiding restored the original order |
| Signed-in bonus Channel Points | The pending bonus remained available with auto-claim off. Twitch credited +50 points after enabling it with 7TV disabled |

The signed-in Following and Channel Points checks used a packaged preview.
The automated Following tests cover both Overview and Live using local fixtures.
The portrait Clips issue was reproduced on signed-in ASMR Clips. The fix is
covered by a browser fixture based on that layout, including multiple clips
from one hidden broadcaster, navigation into Clips, reflow and restoration.

## Purplify 1.0.0

Initial compatibility checks ran on 5 December 2026 on Windows with
Playwright 1.64.1, Google Chrome 158.0.8127.38 and Chromium 105.0.5195.19.

### Automated checks

| Check | Result |
| --- | --- |
| Manifest, version and lockfile agreement, permissions, assets, documentation links and JavaScript syntax | Passed |
| Unit regressions | 4 passed |
| Browser suite on Chrome 158 | 41 passed |
| Browser suite on Chromium 105 | 41 passed using the packaged runtime and local fixtures |
| Browser suite after updating to Playwright 1.65.2 | 41 passed on Windows with Chrome for Testing 159.0.8154.6 |
| GitHub Actions for the private `v1.0.0` tag | Windows and Linux package checks passed. The Linux browser suite passed |
| Release package file list, archive integrity and SHA-256 verification | Passed |
| Fresh Chrome profile with the release extension | Popup and icon loaded, all count filters off, zero saved preferences or hidden streamers, and only the built-in categories |

The browser suite exercises settings controls, keyboard focus, backups, hidden
streamer menus, stacked Undo toasts with independent expiry and grid reflow,
count filters, sidebar and chat placement, offline previews, and homepage
behaviour on local fixtures. Popup rendering tests mock storage. Installed
extension tests use real browser local storage in a temporary profile.

### Live Twitch checks

The four live smoke checks and the 16 additional layout checks ran on Chrome
158 with the release extension in temporary, signed-out profiles. The live
smoke suite was rerun on the rebuilt ZIP with `aws` as the default offline channel.

| Check | Result |
| --- | --- |
| Hide and restore a directory card | Passed |
| Hide two live directory cards, verify stacked Undo toasts, restore one and let the other expire | Passed using test menus on the signed-out directory |
| Collapse hidden-streamer gaps on category and channel Clips pages and restore the clips | Passed |
| Hide the offline banner on Home, About, Clips, Videos and Schedule and keep the VOD paused after replay attempts and reload | Passed |
| Pause the separate AWS channel trailer while its offline banner is hidden, including after a replay attempt and reload | Passed |
| Match the exposed offline channel edge to the page background in Twitch dark and light mode | Passed |
| Live playback and left chat in theatre mode with collapse, reopen and resize | Passed |
| Sidebar and chat on either side of the live player at 1280px and 1920px | All eight combinations passed |
| Right sidebar with a left-chat preference on a compact offline Home page | Passed |
| Category-header shortcuts on ASMR and Fortnite | Passed |
| Custom homepage and category navigation with Twitch’s native mini-player | Passed |

## Coverage limits

- Chrome 105 is the manifest’s install minimum. The version-105 test used
  Playwright’s Chromium build with local fixtures. Testing on branded Chrome
  105 and live Twitch at that version was outside this run.
  [Playwright’s Chromium build record](https://raw.githubusercontent.com/microsoft/playwright/v1.25.0/packages/playwright-core/browsers.json)
- For live Twitch, use one of the two latest Chrome versions covered by
  [Twitch’s browser support policy](https://help.twitch.tv/s/article/supported-browsers?language=en_US).
- The temporary-profile check opens the popup document directly. The pinned
  toolbar, native signed-in Twitch menus and enlarged display settings have
  separate manual checks in the [release checklist](RELEASING.md#manual-browser-checks).
- Twitch can serve different layouts by account or change them over time.
  The [live smoke test](RELEASING.md#repeatable-live-twitch-smoke-test) can be
  rerun against the current site.
