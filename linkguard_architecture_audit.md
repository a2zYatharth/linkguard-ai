# LinkGuard AI: Technical Audit & Architecture Redesign Report

> [!NOTE]
> **Executive Summary**
> This report provides a comprehensive architectural audit and redesign strategy for LinkGuard AI. The focus is on transitioning from a standard synchronous scanning model to a highly optimized, low-latency, cache-first pipeline suitable for real-time, imperceptible browser environments in 2026.

---

## 1) Project Audit

### What the Project Does
LinkGuard AI is a real-time malicious URL detection system utilizing a Chrome Extension (Manifest V3) and a Python/Flask backend. It scans links on web pages to provide instant safety warnings leveraging threat-intel APIs and URL feature analysis.

### Current Strengths
- **Decoupled Architecture:** Using a Python backend allows for heavy ML processing and keeps API secrets secure off the client.
- **High-Fidelity Intel:** Integration with VirusTotal and URLhaus guarantees high accuracy for known threats.
- **Modern Extension Standard:** Manifest V3 ensures compliance with current browser security and performance guidelines.

### Likely Weaknesses / Bottlenecks
- **Network I/O Blocking:** Sending every URL to the backend synchronously will destroy page performance on link-heavy sites (e.g., Reddit, Twitter).
- **Rate Limiting & Cost:** Naively querying VirusTotal/URLhaus for every link will exhaust API limits in minutes.
- **High Latency:** Round-trips to the backend take 50-300ms. Waiting for this before rendering UI indicators causes jarring layout shifts or delayed feedback.
- **Flask Concurrency:** Standard synchronous Flask handles concurrent requests poorly; scanning 100 links on a page could easily choke a basic WSGI server.

### Missing Production-Grade Features
- Local caching (Bloom Filters / IndexedDB) for known safe domains.
- Viewport-aware scanning (only scanning what the user can see).
- Client-side fast-heuristics ML model (TensorFlow.js / ONNX Web).
- Click interception (handling cases where a user clicks before the backend finishes).

---

## 2) Low-Latency Detection Architecture

To achieve **instant verdicts**, we must adopt a **Cache-First, Optimistic-UI** architecture. The golden rule: *Never block the main thread, and never send a network request if you don't have to.*

### Stage 0: URL Normalization + Cache Lookup
- **Purpose:** Eliminate redundant work and immediately clear known-safe/known-bad URLs.
- **Logic:** Strip fragments (`#`), normalize query parameters, lowercase domains. Check against an in-memory Bloom filter (Top 1M safe domains) and IndexedDB LRU cache.
- **Runs Where:** Content Script & Service Worker.
- **Latency Target:** `< 2ms`
- **Optimization:** Distribute a compressed Bloom filter (e.g., Tranco top 100k) with the extension updates.

### Stage 1: Ultra-Fast Local Heuristic/ML Scoring
- **Purpose:** Score URLs that missed the cache *before* hitting the backend.
- **Logic:** Extract basic lexical features (length, digits, punycode, IPs). Run a lightweight inference model (e.g., Logistic Regression via WebAssembly). If score is extremely low, mark Safe. If suspicious, queue for Stage 2.
- **Runs Where:** Service Worker (Manifest V3 background script).
- **Latency Target:** `< 10ms`
- **Optimization:** Use a quantized ONNX model or raw JS math for inference to avoid heavy library initialization.

### Stage 2: Async Threat-Intel / API Enrichment
- **Purpose:** Deep analysis for URLs deemed "suspicious" or unknown by Stage 1.
- **Logic:** Batch pending URLs (e.g., chunks of 50). Send to backend. Backend checks Redis cache, then queries VT/URLhaus asynchronously.
- **Runs Where:** Python Backend.
- **Latency Target:** `50 - 200ms`
- **Optimization:** Use asynchronous I/O (`aiohttp` or FastAPI instead of Flask).

### Stage 3: Final Risk Fusion + Confidence
- **Purpose:** Combine ML scores and threat intel to produce a final verdict.
- **Logic:** Weight intel presence heavily. If intel is missing, rely on the backend ML model (XGBoost/LightGBM). Calculate confidence based on domain age and redirect history.
- **Runs Where:** Python Backend.
- **Latency Target:** `< 5ms` (Compute time on backend)

### Stage 4: UI Annotation / Warning / Block
- **Purpose:** Display the verdict to the user smoothly.
- **Logic:** Content script receives WebSocket/SSE or batched polling response. Updates DOM elements with subtle icons. If a user clicks a pending/suspicious link, intercept the click (`e.preventDefault()`), show a loading overlay, and wait for Stage 3.
- **Runs Where:** Content Script.
- **Latency Target:** `< 5ms` (Main thread execution)
- **Optimization:** Use CSS classes and pseudo-elements (`::after`) instead of injecting heavy DOM nodes to prevent reflows.

---

## 3) Best Algorithms

For 2026-era architectures, deep learning is often overkill for raw URL string analysis when latency is critical. Tree-based and linear models reign supreme for tabular/lexical data.

| Pipeline Stage | Recommended Algorithm | Why | Speed | Accuracy Tradeoff | Runs Where |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Stage 1 (Fast)** | **Logistic Regression** (or tiny NN) | Math can be hardcoded in JS. Zero library overhead. | `< 1ms` | Lower recall on complex obfuscations, high precision. | Service Worker |
| **Stage 3 (Final)** | **LightGBM** | Best-in-class for tabular features. Extremely fast inference, handles sparse data well. | `2-5ms` | Slightly lower accuracy than deep char-CNNs, but 100x faster. | Backend |
| **Phishing / Typo** | **Levenshtein/Jaro-Winkler** + **Random Forest** | RF avoids overfitting on lexical noise. Distance metrics catch brand impersonation. | `5-10ms` | Slower than linear models, requires brand list. | Backend |
| **Anomaly** | **Isolation Forest** | Great for detecting zero-day URL structures not seen in training data. | `5ms` | Can flag novel but safe CDNs as anomalies (False Positives). | Backend |

> [!TIP]
> **Recommendation:** Ditch pure Flask for the backend ML serving. Use **FastAPI** with `ONNXRuntime` or `XGBoost` for the Stage 3 backend model to handle concurrent batch scoring efficiently.

---

## 4) Maliciousness Benchmark Redesign

A rigid "Safe vs Malicious" binary is outdated. Modern scoring requires a weighted fusion approach.

### Feature Weights (Sample Framework)
1. **Lexical Score (W_lex = 0.20):** NLP/ML score on the URL string itself.
2. **Domain Trust Score (W_dom = 0.25):** Domain age, ASN reputation, Alexa/Tranco rank.
3. **Redirect Risk (W_red = 0.10):** Number of hops, cross-border redirects.
4. **Threat-Intel Score (W_intel = 0.45):** VT/URLhaus hits. (Overrides others if > 0).

### Scoring Formula
```python
# Base ML/Heuristic Score (0 to 1)
base_risk = (lexical_score * 0.20) + (domain_risk * 0.25) + (redirect_risk * 0.10)

# Fusion with Threat Intel
if threat_intel_hits > 0:
    final_score = min(1.0, base_risk + 0.50 + (threat_intel_hits * 0.10))
else:
    final_score = base_risk

# Confidence Score
confidence = min(1.0, (domain_age_days / 365) * 0.5 + (known_asn * 0.5))
```

### Output Mapping
- **0.00 - 0.20:** Safe (Green)
- **0.21 - 0.40:** Low Risk (Gray/None)
- **0.41 - 0.65:** Suspicious (Yellow - "Proceed with caution")
- **0.66 - 0.85:** High Risk (Orange - "Likely phishing/scam")
- **0.86 - 1.00:** Malicious (Red - Blocked)

---

## 5) Feature Engineering Plan

### Stage 1 Fast Features (Extracted in Browser via Regex/JS)
- URL Length, Domain Length, Path Length.
- Count of digits, hyphens, dots, `@` symbols.
- Presence of IP address (IPv4/IPv6) instead of domain.
- Suspicious keyword regex (`login`, `secure`, `verify`, `account`, `update`).
- Punycode detection (`xn--`).
- Top-Level Domain (TLD) risk (e.g., `.xyz`, `.top`, `.tk` flag higher).

### Stage 2 Backend Features (Extracted via Python)
- **Domain Age:** via WHOIS API (cached).
- **ASN Risk:** Is it a known bulletproof host?
- **Brand Impersonation:** Levenshtein distance against top 100 brands (e.g., `paypal` vs `paypa1`).
- **Entropy:** Shannon entropy of the URL path (detects randomly generated malware DGA paths).
- **Shortener Check:** Is it `bit.ly`, `t.co`? (Requires unshortening/redirect tracing).

> [!WARNING]
> **Features to Avoid for Real-Time:**
> - Active Page Content Scraping (Fetching the HTML of every link takes seconds and massive bandwidth).
> - Synchronous DNS lookups on the client.
> - Deep NLP embeddings (BERT) on URLs (too slow for 500 links on a page).

---

## 6) Performance Optimization Plan

### Extension (Client-Side)
- **Viewport Prioritization (Must-Do):** Use `IntersectionObserver`. Only extract and queue links that are currently visible on the user's screen.
- **MutationObserver Debouncing:** For SPAs (React/Vue), wrap the DOM observer in a 300ms debounce to prevent firing hundreds of times during a single page render.
- **Batching:** Queue visible links into a buffer. Flush the buffer to the Service Worker every 250ms via `chrome.runtime.sendMessage`.
- **Deduplication:** Maintain a `Set()` of URLs in the content script. Never scan the same `href` twice on the same page.

### Backend (Server-Side)
- **Async Framework:** Migrate Flask to **FastAPI** to utilize `async/await` for non-blocking VT/URLhaus API calls.
- **Redis In-Memory Cache:** `Redis` is mandatory. Cache VT results for 24 hours. Cache safe domains for 7 days.
- **Batch Endpoints:** Create a `/api/v1/score_batch` endpoint. Never process URLs 1-by-1 over the network.
- **Timeouts:** Hard timeout of 800ms for threat intel APIs. If they fail, fallback to the LightGBM ML model score.

### Network
- Use **MessagePack** instead of JSON for payload compression between the extension and backend.

---

## 7) UX Improvements

- **Subtle Indicators:** Append a small, non-intrusive 12x12px SVG icon next to external links. Do not annotate internal links (e.g., `reddit.com` linking to `reddit.com/r/netsec`).
- **Hover Tooltips:** Native HTML `title` attributes or lightweight floating divs explaining the risk: *"Flagged due to recent domain registration and suspicious TLD."*
- **Click Interception:** If a user clicks a red link, `e.preventDefault()`, show a beautiful, centered modal: *"LinkGuard halted this navigation. This site is known to host malware. [Go Back] [Proceed Anyway]"*.
- **False Positive Pipeline:** Add a "Report as Safe" button in the popup/modal to feed continuous learning.

---

## 8) Security & Privacy

> [!CAUTION]
> **Privacy is the biggest risk for browser extensions.** Users will uninstall if they think you are tracking their browsing history.

- **Safe URL Handling:** **NEVER** send full URLs with query parameters to the backend if they contain PII (e.g., `?token=123&email=x@y.com`). Strip all query parameters unless they are strictly necessary for the ML model.
- **K-Anonymity (Advanced):** Instead of sending the URL, hash it on the client (SHA-256) and send a prefix (e.g., first 4 chars). The backend returns all matching hashes. The client does the final check. (Similar to Google Safe Browsing v4).
- **No API Keys in Extension:** Keep VirusTotal keys strictly in Python backend environment variables.
- **Manifest Permissions:** Request strictly `<all_urls>` (or `activeTab` if scanning on demand), `storage`, and `background`. Avoid unnecessary permissions.

---

## 9) Benchmarking Framework

### Accuracy Metrics
- **Precision:** Out of all links flagged malicious, how many actually were? (Crucial to minimize False Positives).
- **Recall:** Out of all actual malicious links, how many did we catch?
- **FPR Target:** `< 0.1%` (Users will disable the extension if it breaks normal browsing).

### Real-Time Metrics
- **Time to First Visible-Link Annotation (TFA):** Target `< 50ms` (Cache hit) or `< 300ms` (Cache miss).
- **CPU/Memory Overhead:** Chrome Task Manager target `< 50MB` RAM for the extension.

### Test Scenarios
1. **The Reddit Test:** Open a Reddit thread with 500+ DOM nodes and 100 links. Scroll rapidly. Ensure no stuttering (jank).
2. **The PhishTank Test:** Feed 1,000 fresh phishing URLs. Measure Recall and Intel API response times.
3. **The URL Shortener Test:** Validate that `bit.ly/malicious` correctly triggers Stage 2 unshortening.

---

## 10) Implementation Roadmap

### Phase 1: Must-Do MVP Upgrades (Weeks 1-2)
- Implement `IntersectionObserver` in Content Script (only scan visible links).
- Add in-memory `Set()` deduplication on the client.
- Migrate backend to FastAPI + Redis for caching.
- Create `/score_batch` endpoint.

### Phase 2: Major Performance & Scoring (Weeks 3-4)
- Implement Stage 1: Fast local JS heuristics (length, regex, punycode) to immediately clear safe links.
- Integrate LightGBM model on the backend for ML scoring (replacing basic logic).
- Implement click interception (`preventDefault`) for links currently pending a backend scan.

### Phase 3: Advanced Intelligence (Weeks 5-6)
- Add Bloom Filter of Top 1M Tranco domains downloaded locally to the extension.
- Implement Brand Impersonation logic (Levenshtein distance).
- Deploy MessagePack for network compression.

---
**Final Recommended Stack:** 
- **Client:** Manifest V3 + Vanilla JS + IntersectionObserver + Local Bloom Filter.
- **Backend:** FastAPI (Python 3.11+) + Redis + LightGBM + Httpx (async requests to VT/URLhaus).
