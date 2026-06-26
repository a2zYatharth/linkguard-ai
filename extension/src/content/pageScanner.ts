import { extractLinks } from './linkExtractor';
import { attachHooks } from './interactionHooks';
import { MessageType, ExtensionMessage } from '../background/messageTypes';

// Stores URLs that have been sent for scanning to prevent redundant network requests in this session
const sentUrls = new Set<string>();

// Queue for batching links that become visible
const batchQueue = new Set<string>();
let batchTimer: number | null = null;

// Associates an HTMLAnchorElement with its normalized URL for the IntersectionObserver
const nodeUrlMap = new WeakMap<HTMLAnchorElement, string>();

const intersectionObserver = new IntersectionObserver((entries) => {
  let hasNew = false;
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const a = entry.target as HTMLAnchorElement;
      const normalized = nodeUrlMap.get(a);
      
      // If valid and hasn't been sent for scoring yet
      if (normalized && !sentUrls.has(normalized)) {
        batchQueue.add(normalized);
        sentUrls.add(normalized);
        hasNew = true;
      }
      
      // Once it's entered the viewport and been queued, stop observing to save memory/CPU
      intersectionObserver.unobserve(a);
    }
  });

  if (hasNew) {
    scheduleBatchFlush();
  }
}, { 
  rootMargin: '100px' // Trigger slightly before the link actually enters the visible viewport
});

function scheduleBatchFlush() {
  if (batchTimer) return;
  batchTimer = window.setTimeout(() => {
    flushBatch();
    batchTimer = null;
  }, 250); // Flush buffer every 250ms as per design doc
}

function flushBatch() {
  if (batchQueue.size === 0) return;
  const urls = Array.from(batchQueue);
  batchQueue.clear();

  const msg: ExtensionMessage = {
    type: MessageType.VISIBLE_LINKS_BATCH,
    payload: { urls }
  };
  chrome.runtime.sendMessage(msg);
  console.log(`[LinkGuard Content] Flushed ${urls.length} newly visible links to Service Worker`);
}

function scanDOM(root: Document | Element = document) {
  const newLinks = extractLinks(root);
  newLinks.forEach(({ node, normalizedUrl }) => {
    nodeUrlMap.set(node, normalizedUrl);
    intersectionObserver.observe(node);
    attachHooks(node, normalizedUrl);
  });
}

// MutationObserver to detect SPAs (React/Vue/Angular) dynamically adding new links to the DOM
let mutationTimer: number | null = null;
const mutationObserver = new MutationObserver(() => {
  // 300ms debounce to prevent firing hundreds of times during a single React render cycle
  if (mutationTimer) {
    window.clearTimeout(mutationTimer);
  }
  mutationTimer = window.setTimeout(() => {
    scanDOM(document.body);
    mutationTimer = null;
  }, 300);
});

export function initPageScanner() {
  console.log("[LinkGuard Content] Starting Viewport Page Scanner...");
  scanDOM(document);
  mutationObserver.observe(document.body, { childList: true, subtree: true });
}
