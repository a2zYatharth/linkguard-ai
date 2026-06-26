import { MessageType, ExtensionMessage } from '../background/messageTypes';
import { pageVerdicts } from './domAnnotator';
import { VerdictState } from '../shared/types';

const pendingClicks = new Map<string, { anchor: HTMLAnchorElement, target: string }>();

export function attachHooks(anchor: HTMLAnchorElement, normalizedUrl: string) {
  anchor.addEventListener('mouseenter', () => {
    sendHover(normalizedUrl);
  });

  anchor.addEventListener('focus', () => {
    sendHover(normalizedUrl);
  });

  anchor.addEventListener('click', (e) => {
    const verdict = pageVerdicts.get(normalizedUrl);
    const intentTarget = e.ctrlKey || e.metaKey ? '_blank' : (anchor.target || '_self');
    
    if (verdict) {
      if (verdict.state === VerdictState.MALICIOUS || verdict.state === VerdictState.SUSPICIOUS) {
        e.preventDefault();
        const proceed = confirm(`LinkGuard AI Warning:\nThis link is flagged as ${verdict.state}.\n\nAre you sure you want to proceed?`);
        if (proceed) {
           window.open(anchor.href, intentTarget);
        }
      } else if (verdict.state === VerdictState.CHECKING) {
        e.preventDefault();
        anchor.style.cursor = 'progress';
        pendingClicks.set(normalizedUrl, { anchor, target: intentTarget });
      }
    }
    
    sendClick(normalizedUrl);
  });
}

export function resolvePendingClicks(url: string, state: VerdictState) {
  const clickData = pendingClicks.get(url);
  if (!clickData) return;
  
  clickData.anchor.style.cursor = '';
  pendingClicks.delete(url);
  
  if (state === VerdictState.MALICIOUS || state === VerdictState.SUSPICIOUS) {
      const proceed = confirm(`LinkGuard AI Warning:\nThis link is flagged as ${state}.\n\nAre you sure you want to proceed?`);
      if (proceed) {
          window.open(clickData.anchor.href, clickData.target);
      }
  } else if (state === VerdictState.SAFE || state === VerdictState.LOW_RISK) {
      window.open(clickData.anchor.href, clickData.target);
  }
}

function sendHover(url: string) {
  const msg: ExtensionMessage = {
    type: MessageType.HOVER_PRIORITY,
    payload: { url }
  };
  chrome.runtime.sendMessage(msg);
}

function sendClick(url: string) {
  const msg: ExtensionMessage = {
    type: MessageType.CLICK_PRIORITY,
    payload: { url }
  };
  chrome.runtime.sendMessage(msg);
}
