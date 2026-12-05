# Architecture

Purplify is a Manifest V3 extension with no background worker, build step or runtime
package dependencies. The installable runtime lives in `extension/`; the repository
root contains tests, tooling and documentation. Chrome loads `extension/` directly
for development. Release packaging maps those runtime files into the existing
`purplify/` installation folder alongside release documentation.

| Component | Responsibility |
| --- | --- |
| `extension/popup.html`, `extension/popup.css`, `extension/popup.js` | Controls, list editing, storage and JSON backups |
| `extension/content.js` | Read settings; detect recognised Twitch structures; add/remove presentation markers |
| `extension/content.css` | Hide marked elements and apply scoped layout/owned-control styles |
| `extension/page-navigation.js` | Same-origin navigation in the page world, without extension API access |
| `extension/manifest.json` | Permissions, content-script scope and packaged resources |

The content script observes child and text changes, link destinations and
player-type attributes. It also watches the classes on the channel root for
live transitions. Layout work is coalesced into animation frames. Twitch owns
the native player, chat and navigation nodes. Purplify applies presentation
markers and scoped styles to adjust their layout.

Settings are local to a browser profile. Popup edits and supported on-page actions
write Chrome local storage; open content scripts react to `storage.onChanged`.
There is no transactional coordination between separate tabs.

## Intentional constraints and future maintenance

- Defaults/normalisation are duplicated in popup and content scripts. A future
  shared settings module would reduce drift, but needs separate backup tests and
  careful script-loading changes.
- DOM selectors rely on English Twitch desktop markup. Unknown layouts should
  retain native behaviour rather than guessing.
- Native backup schema version is independent of the extension release version.
- Unit regressions use minimal DOM fixtures. Browser tests cover popup rendering
  with mocked storage and installed extension behaviour with Chrome local
  storage in a temporary profile. The separate smoke test loads the release ZIP
  on live Twitch. See the [validation record](VALIDATION.md) for coverage.
- Development dependencies never enter the release archive. Packaging uses an
  explicit file allowlist and fixed metadata. Text line endings are normalised so
  Windows and Linux checkouts have the same input bytes; ZIP compression bytes
  can still vary between Python/zlib versions.
