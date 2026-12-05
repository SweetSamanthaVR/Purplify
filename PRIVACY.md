# Privacy

Purplify processes the Twitch page locally to apply the settings you choose.

- Settings, category shortcuts and hidden-streamer names are kept in Chrome's
  local extension storage, not Chrome sync storage or a Purplify server.
- Purplify does not collect or transmit analytics, browsing history, credentials,
  chat messages or your settings. There is no Purplify account or backend.
- The extension requests only `storage`. Its content script runs on
  `https://www.twitch.tv/*`; its packaged navigation bridge accepts same-origin
  paths to support normal category clicks.
- Export creates a local JSON file. That file contains your settings, saved
  categories and hidden-streamer names. Anyone you share it with can read them.
- Import reads the file you select, validates it and asks before replacing settings.
- Twitch itself still makes its normal network requests and handles its own data.
  Purplify's presentation filtering does not prevent Twitch from loading content.

Remove the extension through Chrome to remove its local extension storage. Exported
backup files remain wherever you saved them until you delete them yourself.

Development tests and GitHub workflows are separate from the installed extension.
Their dependencies are excluded from the release ZIP.
