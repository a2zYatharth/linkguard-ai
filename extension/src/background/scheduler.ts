import { verdictStore } from './verdictStore';
import { VerdictState } from '../shared/types';
import { MessageType, VerdictUpdateMsg } from './messageTypes';
import { scoreUrlLocally } from './localScorer';
import { fetchBackendVerdicts } from './batchClient';

export enum PriorityLevel {
  CLICK = 1,
  HOVER = 2,
  PAGE = 3,
  VISIBLE = 4,
  BACKGROUND = 5
}

interface QueuedItem {
  url: string;
  priority: PriorityLevel;
  tabIds: Set<number>;
}

export class Scheduler {
  private queue: QueuedItem[] = [];
  private batchTimer: number | null = null;
  private scheduledDelay = Infinity;
  
  // Track URLs currently being evaluated by the backend to prevent duplicate requests
  private inFlightUrls = new Set<string>();
  // Maps in-flight URL -> Set of tabIds waiting for the final verdict
  private pendingTabIds = new Map<string, Set<number>>();

  public enqueue(url: string, priority: PriorityLevel, tabId?: number): void {
    const existingIndex = this.queue.findIndex(item => item.url === url);
    
    if (existingIndex !== -1) {
      if (this.queue[existingIndex].priority > priority) {
        this.queue[existingIndex].priority = priority;
      }
      if (tabId) {
        this.queue[existingIndex].tabIds.add(tabId);
      }
    } else {
      this.queue.push({ 
        url, 
        priority, 
        tabIds: new Set(tabId ? [tabId] : []) 
      });
    }

    this.scheduleBatch();
  }

  private scheduleBatch(): void {
    if (this.queue.length === 0) return;
    
    let highestPriority = PriorityLevel.BACKGROUND;
    for (const item of this.queue) {
      if (item.priority < highestPriority) highestPriority = item.priority;
    }
    
    // Dynamic batch timing
    let delay = 1000; // BACKGROUND - wait to group massive link dumps
    if (highestPriority <= PriorityLevel.PAGE) {
      delay = 20; // CLICK, HOVER, PAGE - super urgent, flush almost immediately
    } else if (highestPriority === PriorityLevel.VISIBLE) {
      delay = 250; // VISIBLE - wait for scroll to settle
    }
    
    if (!this.batchTimer || delay < this.scheduledDelay) {
      if (this.batchTimer) self.clearTimeout(this.batchTimer);
      this.scheduledDelay = delay;
      this.batchTimer = self.setTimeout(() => this.flush(), delay);
    }
  }

  private async flush(): Promise<void> {
    this.batchTimer = null;
    this.scheduledDelay = Infinity;
    
    if (this.queue.length === 0) return;

    this.queue.sort((a, b) => a.priority - b.priority);
    // Increased batch size to 100 to handle large pages better while maintaining throughput
    const batch = this.queue.splice(0, 100);
    
    // If there are still items left in the queue, schedule the next tick
    if (this.queue.length > 0) {
        this.scheduleBatch();
    }

    console.log(`[LinkGuard Scheduler] Flushing batch of ${batch.length} URLs (Highest Priority: ${batch[0].priority})`);

    const provisionalUpdatesByTab = new Map<number, string[]>();
    const backendQueue: string[] = [];
    
    batch.forEach(item => {
      // Register waiting tabs in case it goes to backend
      if (!this.pendingTabIds.has(item.url)) {
        this.pendingTabIds.set(item.url, new Set());
      }
      const waitingTabs = this.pendingTabIds.get(item.url)!;
      item.tabIds.forEach(t => waitingTabs.add(t));

      // --- STAGE 1: Fast Local Heuristics ---
      // We check if it's already in flight to avoid duplicate local scoring, 
      // but doing it is cheap enough. We'll score it and send provisional anyway.
      const localResult = scoreUrlLocally(item.url);

      verdictStore.set({
        url: item.url,
        state: localResult.verdict,
        score: localResult.score,
        message: localResult.reasons.join(', ') || 'Cleared locally'
      }, true); // isProvisional = true

      // Group for DOM UI update
      item.tabIds.forEach(tabId => {
        if (!provisionalUpdatesByTab.has(tabId)) provisionalUpdatesByTab.set(tabId, []);
        provisionalUpdatesByTab.get(tabId)!.push(item.url);
      });

      // Decide if we need backend enrichment
      if (localResult.verdict === VerdictState.CHECKING || localResult.verdict === VerdictState.SUSPICIOUS) {
        // Only push to backend if it's not already in flight
        if (!this.inFlightUrls.has(item.url)) {
          this.inFlightUrls.add(item.url);
          backendQueue.push(item.url);
        }
      } else {
        // Resolved locally definitively, clean up pending
        this.pendingTabIds.delete(item.url);
      }
    });

    // Send immediate provisional updates to UI
    this.dispatchUpdates(provisionalUpdatesByTab);

    // --- STAGE 2: Async Backend Fetch ---
    if (backendQueue.length > 0) {
      console.log(`[LinkGuard Scheduler] Fetching backend for ${backendQueue.length} unique URLs`);
      
      const fetchStart = performance.now();
      const finalVerdicts = await fetchBackendVerdicts(backendQueue);
      const fetchLatency = performance.now() - fetchStart;
      console.log(`[LinkGuard Metrics] Backend batch fetch resolved in ${fetchLatency.toFixed(2)}ms`);
      
      const finalUpdatesByTab = new Map<number, string[]>();

      finalVerdicts.forEach(finalVerdict => {
        verdictStore.set(finalVerdict, false); // isProvisional = false (Final)
        this.inFlightUrls.delete(finalVerdict.url);
        
        // Find ALL tabs that were waiting for this URL (across all past batches)
        const waitingTabs = this.pendingTabIds.get(finalVerdict.url);
        if (waitingTabs) {
          waitingTabs.forEach(tabId => {
            if (!finalUpdatesByTab.has(tabId)) finalUpdatesByTab.set(tabId, []);
            finalUpdatesByTab.get(tabId)!.push(finalVerdict.url);
          });
          this.pendingTabIds.delete(finalVerdict.url);
        }
      });

      // Send final updates to UI, seamless replacement in DOM
      this.dispatchUpdates(finalUpdatesByTab);
    }
  }

  private dispatchUpdates(updatesByTab: Map<number, string[]>) {
    updatesByTab.forEach((urls, tabId) => {
      const verdicts = urls.map(url => verdictStore.get(url)).filter(v => v !== null) as any;
      if (verdicts.length === 0) return;
      const msg: VerdictUpdateMsg = {
        type: MessageType.VERDICT_UPDATE,
        payload: { verdicts }
      };
      chrome.tabs.sendMessage(tabId, msg).catch(() => {});
    });
  }
}

export const scheduler = new Scheduler();
