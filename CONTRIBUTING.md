# Contributing

Purplify changes local presentation on Twitch. Changes should be small, reversible
and understandable to someone who only wants a calmer viewing experience.

## Develop

Load the repository's `extension/` folder as an unpacked Chrome extension. Run
development commands from the repository root. Reload the extension and refresh
Twitch after source changes. Run `npm run check` and `npm test` before
submitting changes. Node.js 22+ is required for tooling; Python 3.10+ is required
only for packaging.

If migrating from a source checkout previously loaded at the repository root,
export settings from the old installation before changing its load path. Load
`extension/` and import that backup; a new unpacked path can have a different ID.

Follow [Run the tests](README.md#run-the-tests) for browser and live Twitch
checks. On Linux CI, use `npx playwright install --with-deps chromium`.
To use an existing Chrome installation for the browser suite, set
`CHROME_EXECUTABLE` to its full executable path.

## Changes to Twitch behaviour

- Recognise a narrow, positive DOM structure before hiding or moving anything.
- Undo Purplify's own markers when a feature is disabled or the layout changes.
- Preserve Twitch's DOM ownership; prefer CSS markers over removing native nodes.
- Check live/offline transitions, collapsed chat/navigation and client-side routing.
- Test new defaults, storage normalisation and native backup compatibility together.
- New permissions, network calls or data collection need an explicit design review
  and corresponding privacy documentation before implementation.
- Keep popup and content-script settings definitions in sync. They are currently
  duplicated; there is no shared settings module yet.

Use regression tests for meaningful behaviour and the release checklist for live
compatibility. DOM mocks do not prove compatibility with current Twitch markup.

## Comments

- Explain constraints, workarounds and non-obvious decisions rather than repeating
  what the next line does. Simple HTML markup needs no commentary.
- Use `//` for JavaScript explanations and section labels, `/* ... */` for CSS
  explanations, and `#` for Python notes. Keep the existing licence header style;
  use Python docstrings to describe modules or functions where useful.
- Keep comments beside the code they describe and update them when it changes.
  Distinguish measured examples from fixed requirements and supported behaviour
  from assumptions about Twitch's markup.
- Remove obsolete commented-out code. Use version history to recover old code
  once the project is tracked in Git.

## Reports and pull requests

Use the bug template for layout problems. Include the page type, relevant settings,
browser version and reproduction steps. Redact usernames and messages in images;
do not attach your settings backup unless you intend to disclose its saved lists.

Describe the problem, resulting behaviour and checks performed. Keep unrelated
reformatting separate from functional changes. Update the Unreleased changelog.
