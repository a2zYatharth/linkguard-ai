# LinkGuard AI

LinkGuard AI is a real-time, low-latency malicious URL detection system engineered with a Cache-First, Optimistic-UI architecture. It consists of a Manifest V3 Chrome Extension and a Python/FastAPI backend powered by Machine Learning (LightGBM) and heuristic threat analysis.

## Project Architecture

The system is designed to provide immediate security annotations on web pages without degrading browser performance.

1. **Extension (Frontend):** 
   - **Content Script:** Extracts links dynamically as they enter the user's viewport.
   - **Service Worker / Scheduler:** Implements a dynamic, priority-based queuing system. Links that the user is actively interacting with (clicks, hovers) are flushed to the backend instantly (20ms), while background DOM links are batched and delayed (1000ms) to prevent network congestion.
   - **Local Scorer (Stage 1):** Provides an instant `PROVISIONAL` verdict based on lightweight Regex heuristics.
   - **Verdict Cache:** Uses `chrome.storage.local` with a Stale-While-Revalidate TTL strategy to eliminate redundant backend round-trips.

2. **Backend (Python / FastAPI):**
   - **Redirect Resolver:** Safely unrolls shorteners (`bit.ly`, etc.) to find the true destination.
   - **Feature Extractor:** Converts URLs into numerical vectors, analyzing Shannon Entropy, social engineering keywords, deceptive subdomains, and open-redirect query bait.
   - **Scoring Engine:** A hybrid ML pipeline. Attempts to score the URL via a LightGBM Booster. Gracefully degrades to a complex heuristic ruleset if the model is unavailable. 
   - **Threat Intel Fusion:** Cross-references the URL with VirusTotal/URLhaus, overriding heuristic scores if raw malware is detected.

## Repository Structure

- `/extension`: The Manifest V3 Chrome Extension (TypeScript, CSS).
- `/backend`: The FastAPI scoring and threat-intel API (Python).
- `/benchmark`: The evaluation framework to test zero-day detection capabilities against modern phishing links.

## Quick Start

See the individual module READMEs for detailed setup instructions:
- [Backend Setup & API Guide](backend/README.md)
- [Extension Installation Guide](extension/README.md)
- [Benchmarking Guide](benchmark/README.md)

## Verdict States

LinkGuard AI uses a strict state machine to categorize URLs:
- `SAFE` (Green): Cleared by heuristics or ML model.
- `LOW_RISK` (Gray): Minor anomalies but insufficient evidence to block.
- `CHECKING` (Blue Pulse): Stage 1 Provisional state while awaiting backend resolution.
- `SUSPICIOUS` (Orange): Strong heuristic flags (Brand impersonation, high entropy, social engineering) but no active threat intel hits.
- `MALICIOUS` (Red): Confirmed threat via VirusTotal, URLhaus, or extremely aggressive heuristics.
- `UNKNOWN` / `ERROR`: Network failures or timeouts.
