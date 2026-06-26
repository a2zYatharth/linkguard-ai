import { LinkVerdict, VerdictState } from '../shared/types';
import { linkNodeMap } from './linkExtractor';

export const pageVerdicts = new Map<string, LinkVerdict>();

export function annotateLinks(verdicts: LinkVerdict[]) {
  verdicts.forEach(verdict => {
    // Track it locally so the popup can summarize the page state
    pageVerdicts.set(verdict.url, verdict);

    // 1. O(1) Lookup: Get all DOM nodes mapping to this normalized URL
    const nodes = linkNodeMap.get(verdict.url);
    if (!nodes || nodes.length === 0) return;

    // 2. Map verdict state to CSS class
    const stateClass = getStateClass(verdict.state);

    nodes.forEach(node => {
      // 3. Remove any previous state classes (Provisional -> Final update replacement)
      node.classList.remove(
        'linkguard-safe', 
        'linkguard-low_risk', 
        'linkguard-checking', 
        'linkguard-suspicious', 
        'linkguard-malicious',
        'linkguard-unknown',
        'linkguard-error'
      );

      // 4. Apply the new state
      node.classList.add('linkguard-annotated', stateClass);

      // 5. Add native hover tooltip explaining the score/reasoning
      if (verdict.message) {
        node.setAttribute('title', `LinkGuard: ${verdict.message}`);
      }
    });
  });
}

function getStateClass(state: VerdictState): string {
  // Converts VerdictState.LOW_RISK to 'linkguard-low_risk'
  return `linkguard-${state.toLowerCase()}`;
}

export function evaluatePageRisk(pageUrl: string) {
  let maliciousCount = 0;
  let suspiciousCount = 0;
  
  const pageVerdict = pageVerdicts.get(pageUrl);
  
  pageVerdicts.forEach(v => {
    if (v.url === pageUrl) return;
    if (v.state === VerdictState.MALICIOUS) maliciousCount++;
    else if (v.state === VerdictState.SUSPICIOUS) suspiciousCount++;
  });
  
  let aggregateRisk = VerdictState.SAFE;
  
  // Rule 1: If the page itself is malicious/suspicious, that overrides everything
  if (pageVerdict && (pageVerdict.state === VerdictState.MALICIOUS || pageVerdict.state === VerdictState.SUSPICIOUS)) {
    aggregateRisk = pageVerdict.state;
  } 
  // Rule 2: If there are known malicious links on the page, the page is compromised
  else if (maliciousCount > 0) {
    aggregateRisk = VerdictState.MALICIOUS;
  } 
  // Rule 3: Heavy presence of suspicious links
  else if (suspiciousCount >= 3) {
    aggregateRisk = VerdictState.SUSPICIOUS;
  }
  
  if (aggregateRisk === VerdictState.MALICIOUS || aggregateRisk === VerdictState.SUSPICIOUS) {
    renderBanner(aggregateRisk, maliciousCount, suspiciousCount);
  }
}

function renderBanner(risk: VerdictState, maliciousCount: number, suspiciousCount: number) {
  let banner = document.getElementById('linkguard-page-banner');
  
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'linkguard-page-banner';
    
    // Create inner HTML structure
    banner.innerHTML = `
      <div class="linkguard-banner-icon"></div>
      <div class="linkguard-banner-content">
        <p class="linkguard-banner-title"></p>
        <p class="linkguard-banner-desc"></p>
      </div>
      <button class="linkguard-banner-close">&times;</button>
    `;
    
    document.body.appendChild(banner);
    
    const closeBtn = banner.querySelector('.linkguard-banner-close');
    closeBtn?.addEventListener('click', () => {
      if (banner) banner.style.display = 'none';
    });
  }
  
  // Update state
  banner.className = risk.toLowerCase();
  
  const icon = banner.querySelector('.linkguard-banner-icon');
  const title = banner.querySelector('.linkguard-banner-title');
  const desc = banner.querySelector('.linkguard-banner-desc');
  
  if (icon && title && desc) {
    if (risk === VerdictState.MALICIOUS) {
      icon.textContent = '🚨';
      title.textContent = 'Critical Security Warning';
      desc.textContent = `This page or its contents are highly malicious. (${maliciousCount} threats detected)`;
    } else {
      icon.textContent = '⚠️';
      title.textContent = 'Suspicious Page Activity';
      desc.textContent = `Multiple suspicious links detected (${suspiciousCount}). Proceed with caution.`;
    }
  }
}
