# LinkGuard AI Chrome Extension

A Manifest V3 extension that provides real-time DOM annotations for malicious links without breaking page UX.

## Setup Instructions

1. **Install Node.js & Dependencies**
   ```bash
   cd extension
   npm install
   ```
2. **Build the Extension**
   ```bash
   npm run build
   ```
   *(Assuming an esbuild or webpack configuration exists that outputs to `/dist`)*
3. **Load into Chrome**
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable **Developer mode** in the top right.
   - Click **Load unpacked** and select the `/extension` directory.

## Testing the Extension

1. Ensure the Python backend is running locally on `http://localhost:8000`.
2. Browse to any website (e.g., `https://github.com`).
3. You will see small, non-intrusive icons next to links (Green checks for safe, Blue pulsing for checking).
4. Click the LinkGuard AI extension icon in the toolbar to view the Page-Level Risk Dashboard.
5. If the system flags a link as Suspicious or Malicious, a warning banner will slide in at the bottom right of the page. You can report false positives directly from the Popup Dashboard.

## Architecture Notes
- **Optimistic UI:** Links are immediately styled with Stage 1 provisional heuristics (e.g. basic regex) without waiting for the network.
- **Dynamic Scheduler:** Prioritizes URLs the user interacts with (clicks, hovers) over URLs hidden deep in the DOM. Cross-batch deduplication guarantees a URL is never requested twice while in-flight.
- **DOM Stability:** Annotations rely on native CSS pseudo-elements (`::after`) where possible, avoiding heavy, reflow-inducing DOM modifications on large pages.
