import { LinkVerdict } from '../shared/types';

interface StoreEntry {
  verdict: LinkVerdict;
  timestamp: number;
  isProvisional: boolean; // e.g., waiting on backend confirmation
}

export class VerdictStore {
  private cache = new Map<string, StoreEntry>();
  
  // Default TTL for cached verdicts (e.g. 24 hours)
  private readonly DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; 

  constructor() {
    this.initFromStorage();
  }

  private async initFromStorage() {
    try {
      const data = await chrome.storage.local.get('linkguard_verdict_cache');
      if (data.linkguard_verdict_cache) {
        const parsed = JSON.parse(data.linkguard_verdict_cache);
        for (const [url, entry] of Object.entries(parsed)) {
          // Only load into memory if not completely expired
          if (!this.isEntryExpired(entry as StoreEntry)) {
            this.cache.set(url, entry as StoreEntry);
          }
        }
      }
    } catch (e) {
      console.error("[LinkGuard] Failed to load cache from storage:", e);
    }
  }

  private async persistToStorage() {
    try {
      const plainObj = Object.fromEntries(this.cache.entries());
      await chrome.storage.local.set({ linkguard_verdict_cache: JSON.stringify(plainObj) });
    } catch (e) {
      console.warn("[LinkGuard] Failed to persist cache:", e);
    }
  }

  private isEntryExpired(entry: StoreEntry): boolean {
    const ttl = entry.verdict.expiresAt 
      ? (entry.verdict.expiresAt * 1000) - Date.now() 
      : this.DEFAULT_TTL_MS - (Date.now() - entry.timestamp);
      
    return ttl <= 0;
  }

  public get(url: string): LinkVerdict | null {
    const entry = this.cache.get(url);
    if (!entry) return null;

    if (this.isEntryExpired(entry)) {
      // Stale-while-revalidate: it's expired, so we return the stale value for instant UI update.
      // The caller will see it as provisional because isProvisional will return true.
      return entry.verdict;
    }

    return entry.verdict;
  }

  public set(verdict: LinkVerdict, isProvisional: boolean = false): void {
    this.cache.set(verdict.url, {
      verdict,
      timestamp: Date.now(),
      isProvisional
    });
    // Only persist final verdicts to avoid excessive extension storage writes
    if (!isProvisional) {
      this.persistToStorage();
    }
  }

  public has(url: string): boolean {
    return this.get(url) !== null;
  }

  public isProvisional(url: string): boolean {
    const entry = this.cache.get(url);
    if (!entry) return false;
    
    // If it's expired, we treat it as provisional so it gets queued for background refresh
    if (this.isEntryExpired(entry)) {
      return true;
    }

    return entry.isProvisional;
  }
}

export const verdictStore = new VerdictStore();
