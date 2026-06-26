import { MessageType, ExtensionMessage, VerdictUpdateMsg } from './messageTypes';
import { verdictStore } from './verdictStore';
import { scheduler, PriorityLevel } from './scheduler';

console.log("[LinkGuard SW] Service Worker started.");

// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
  const tabId = sender.tab?.id;

  switch (message.type) {
    case MessageType.PAGE_INITIALIZED:
      handlePageInitialized(message, tabId, sendResponse);
      return true; // Keep channel open for the async response
      
    case MessageType.VISIBLE_LINKS_BATCH:
      handleVisibleLinks(message, tabId);
      break;

    case MessageType.HOVER_PRIORITY:
      handleHoverPriority(message, tabId);
      break;

    case MessageType.CLICK_PRIORITY:
      handleClickPriority(message, tabId);
      break;

    default:
      console.warn("[LinkGuard SW] Unknown message type:", message);
  }
});

function handlePageInitialized(message: ExtensionMessage, tabId: number | undefined, sendResponse: (response: any) => void) {
  if (message.type !== MessageType.PAGE_INITIALIZED) return;
  const url = message.payload.url;
  
  // Acknowledge initialization
  sendResponse({ status: "ok", message: "Page initialized received by SW." });
  
  // Process the main page URL first
  processUrls([url], PriorityLevel.PAGE, tabId);
}

function handleVisibleLinks(message: ExtensionMessage, tabId: number | undefined) {
  if (message.type !== MessageType.VISIBLE_LINKS_BATCH) return;
  processUrls(message.payload.urls, PriorityLevel.VISIBLE, tabId);
}

function handleHoverPriority(message: ExtensionMessage, tabId: number | undefined) {
  if (message.type !== MessageType.HOVER_PRIORITY) return;
  processUrls([message.payload.url], PriorityLevel.HOVER, tabId);
}

function handleClickPriority(message: ExtensionMessage, tabId: number | undefined) {
  if (message.type !== MessageType.CLICK_PRIORITY) return;
  processUrls([message.payload.url], PriorityLevel.CLICK, tabId);
}

/**
 * Normalizes flow: checks cache first, then delegates misses to priority queues
 */
function processUrls(urls: string[], priority: PriorityLevel, tabId?: number) {
  const cachedVerdicts = [];

  for (const url of urls) {
    const cached = verdictStore.get(url);
    
    if (cached && !verdictStore.isProvisional(url)) {
      // Definitively cached fresh final verdict
      cachedVerdicts.push(cached);
    } else {
      // Missed cache, or cache is stale/provisional. Queue for processing pipeline.
      // Stale-while-revalidate: We still return the stale value instantly for UI rendering!
      if (cached) {
         cachedVerdicts.push(cached);
      }
      scheduler.enqueue(url, priority, tabId);
    }
  }

  // Instantly return cache hits to the content script without hitting the scheduler delay
  if (cachedVerdicts.length > 0 && tabId) {
    const msg: VerdictUpdateMsg = {
      type: MessageType.VERDICT_UPDATE,
      payload: { verdicts: cachedVerdicts }
    };
    chrome.tabs.sendMessage(tabId, msg).catch((e) => {
       console.warn("[LinkGuard SW] Error sending cache hits to tab:", e);
    });
  }
}
