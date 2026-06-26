interface PopupStats {
  pageVerdict: any;
  counts: Record<string, number>;
  flagged: any[];
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const activeTab = tabs[0];
    
    if (!activeTab || !activeTab.id) {
      showError("Cannot access current tab.");
      return;
    }
    
    chrome.tabs.sendMessage(activeTab.id, { type: 'POPUP_GET_STATS' }, (response: PopupStats) => {
      if (chrome.runtime.lastError || !response) {
        showError("LinkGuard is not fully active on this page. Refresh to scan.");
        return;
      }
      renderStats(response);
    });
  } catch (e) {
    showError("Extension error occurred.");
  }
});

function showError(msg: string) {
  const pageVerdictLabel = document.getElementById('pageVerdictLabel');
  if (pageVerdictLabel) {
    pageVerdictLabel.textContent = msg;
    pageVerdictLabel.className = 'verdict unknown';
  }
}

function renderStats(stats: PopupStats) {
  // Update main page status
  const pageVerdictLabel = document.getElementById('pageVerdictLabel');
  const pageMessage = document.getElementById('pageMessage');
  if (pageVerdictLabel) {
    const state = stats.pageVerdict.state;
    pageVerdictLabel.textContent = state.replace('_', ' ');
    pageVerdictLabel.className = `verdict ${state.toLowerCase()}`;
    
    if (pageMessage && stats.pageVerdict.message) {
      pageMessage.textContent = stats.pageVerdict.message;
    }
  }

  // Update counts
  setCount('countSafe', stats.counts.SAFE || 0);
  setCount('countChecking', stats.counts.CHECKING || 0);
  setCount('countSuspicious', stats.counts.SUSPICIOUS || 0);
  setCount('countMalicious', stats.counts.MALICIOUS || 0);

  // Update flagged list
  const flaggedList = document.getElementById('flaggedList');
  if (flaggedList) {
    if (stats.flagged.length === 0) {
      flaggedList.innerHTML = '<div class="empty-state">No threats detected on this page.</div>';
    } else {
      flaggedList.innerHTML = ''; // clear
      stats.flagged.slice(-5).forEach(f => {
        const div = document.createElement('div');
        div.className = `flagged-item ${f.state.toLowerCase()}`;
        div.innerHTML = `
          <div class="flagged-url" title="${f.url}">${f.url}</div>
          <div class="flagged-reason">${f.message || 'Suspicious signals detected'}</div>
          <button class="report-btn" data-url="${f.url}" data-state="${f.state}">Report False Positive</button>
        `;
        flaggedList.appendChild(div);
      });
      
      // Attach single event listener for reporting
      flaggedList.addEventListener('click', async (e) => {
        const btn = (e.target as HTMLElement).closest('.report-btn') as HTMLButtonElement;
        if (!btn) return;
        
        const url = btn.dataset.url;
        const state = btn.dataset.state;
        if (!url || !state) return;
        
        btn.textContent = 'Submitting...';
        btn.disabled = true;
        
        try {
          const response = await fetch('http://localhost:8000/api/v1/feedback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              url: url,
              reported_verdict: state,
              feedback_type: 'FALSE_POSITIVE',
              comments: 'Submitted from popup dashboard'
            })
          });
          
          if (response.ok) {
            btn.textContent = 'Reported ✓';
            btn.classList.add('success');
          } else {
            throw new Error('Failed to submit');
          }
        } catch (err) {
          btn.textContent = 'Error';
          btn.disabled = false;
        }
      });
    }
  }
}

function setCount(id: string, count: number) {
  const el = document.getElementById(id);
  if (el) el.textContent = count.toString();
}
