import { MessageType, ExtensionMessage } from '../background/messageTypes';
import { VerdictState } from '../shared/types';
import { normalizeUrl } from '../background/normalizer';
import { initPageScanner } from './pageScanner';
import { annotateLinks, pageVerdicts, evaluatePageRisk } from './domAnnotator';
import { resolvePendingClicks } from './interactionHooks';

// Content Script Initialization
function init() {
  const initStart = performance.now();
  const rawPageUrl = window.location.href;
  const normalizedPageUrl = normalizeUrl(rawPageUrl) || rawPageUrl;
  
  console.log("[LinkGuard Content] Initializing on:", normalizedPageUrl);

  const msg: ExtensionMessage = {
    type: MessageType.PAGE_INITIALIZED,
    payload: {
      url: normalizedPageUrl,
      title: document.title
    }
  };

  chrome.runtime.sendMessage(msg, (response) => {
    if (chrome.runtime.lastError) {
      console.warn("[LinkGuard Content] Error sending PAGE_INITIALIZED:", chrome.runtime.lastError.message);
      return;
    }
    const initLatency = performance.now() - initStart;
    console.log(`[LinkGuard Metrics] SW Page Initialization handshake took ${initLatency.toFixed(2)}ms`);
    console.log("[LinkGuard Content] Received response from SW:", response);
    
    // Kick off dynamic page scanner with viewport prioritization
    initPageScanner();
  });
}

// Listen for updates from Service Worker and Popup
chrome.runtime.onMessage.addListener((message: any, sender, sendResponse) => {
  if (message.type === MessageType.VERDICT_UPDATE) {
    console.log("[LinkGuard Content] Received VERDICT_UPDATE for URLs:", message.payload.verdicts.length);
    
    // Apply DOM Annotations directly to the mapped nodes
    annotateLinks(message.payload.verdicts);
    
    // Resolve any clicks waiting for these verdicts
    message.payload.verdicts.forEach((v: {url: string, state: VerdictState}) => {
      resolvePendingClicks(v.url, v.state);
    });
    
    // After annotating, evaluate overall page risk
    const pageUrl = normalizeUrl(window.location.href) || window.location.href;
    evaluatePageRisk(pageUrl);
    
  } else if (message.type === 'POPUP_GET_STATS') {
    const counts: Record<string, number> = { SAFE: 0, LOW_RISK: 0, CHECKING: 0, SUSPICIOUS: 0, MALICIOUS: 0, UNKNOWN: 0, ERROR: 0 };
    const flagged: any[] = [];
    
    const pageUrl = normalizeUrl(window.location.href) || window.location.href;
    const pageVerdict = pageVerdicts.get(pageUrl) || { url: pageUrl, state: VerdictState.UNKNOWN, message: 'Scan not completed.' };

    pageVerdicts.forEach(verdict => {
      // Don't count the main page itself in the links count
      if (verdict.url === pageUrl) return; 
      
      counts[verdict.state] = (counts[verdict.state] || 0) + 1;
      
      if (verdict.state === VerdictState.SUSPICIOUS || verdict.state === VerdictState.MALICIOUS) {
        flagged.push(verdict);
      }
    });

    sendResponse({
      pageVerdict,
      counts,
      flagged
    });
    return true; // Keep channel open for sync response
  }
});

// Run initialization
init();
