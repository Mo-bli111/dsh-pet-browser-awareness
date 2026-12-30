# Pet browser awareness

This companion plugin lets your dsh-pet desktop pet understand the web page you are looking at when you talk to it. On each pet chat message it asks the companion browser extension for the active **Chrome or Edge** tab and appends only these facts to the pet's conversation context:

- page title
- page URL (including query string and fragment)
- selected text (at most 3,000 characters are sent to the model)

It never reads the full page body or takes screenshots.

## Setup

Requirements: Windows, DSH `0.4.0-rc.1`, `dsh-pet@0.4.14`, Chrome or Edge, Node.js 22+.

1. In the repository root run:

   ```powershell
   node scripts/configure-token.mjs
   ```

   This creates `bridge-token.txt` and `extension/bridge-config.js`. Both contain the local pairing secret and are ignored by `.gitignore`; do not commit them.

2. In DSH, add this repository directory as a local plugin/bundle and enable it. Restart DSH if the plugin manager asks you to.

3. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge, enable Developer mode, choose **Load unpacked**, and select the repository's `extension` folder. The browser asks for permission to read and change data on all websites; this is needed to read the selected text of ordinary pages.

4. In the pet's settings choose **浏览器感知（按需）** / **Browser awareness** (provider id: `browser-awareness`) as the memory provider.

## Usage

Open a normal `http` or `https` page. You can select some text, then open the pet chat and ask something like:

- “看看我选中的这段是什么意思”
- “我现在看的页面在讲什么”
- “帮我看看这个页面”

## Privacy and limits

- The extension only talks to the local plugin at `127.0.0.1:7341`. Page content is kept in memory for the current request and is not written to disk or logged by this plugin.
- When you send a pet chat message, the current tab's title, URL, and selected text are added to that chat request and sent to the model the pet uses. Use the toolbar popup of the extension to pause sharing while browsing sensitive pages.
- Internal pages such as `chrome://`, `edge://`, the extension store, and built-in PDF viewers may not expose selected text. They are either skipped or shared with an empty selection.
- If the extension is paused, not loaded, or the bridge is unreachable, the pet is told that it cannot see the page; it should not invent page content.

## Troubleshooting

- **The pet says it cannot see the page**: make sure the configure-token script has run, the extension is loaded and not paused, and the DSH plugin is enabled.
- **The extension popup says the pet plugin is not responding**: confirm DSH is running and nothing else occupies `127.0.0.1:7341`.
- **The first chat right after browser start cannot read the page**: wait for the extension's background worker to connect and send the message again.
- **Rotate the token**: run `node scripts/configure-token.mjs --force`, reload the extension, then reload the DSH plugin or restart DSH. Never commit the generated files.
- **Advanced configuration**: the host plugin also accepts `token` in its plugin config or the `DSH_PET_BROWSER_TOKEN` environment variable; both take priority over `bridge-token.txt`.
