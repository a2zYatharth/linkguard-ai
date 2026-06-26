# LinkGuard AI Backend

A high-performance FastAPI service designed to score URLs for malicious intent.

## Setup Instructions

1. **Prerequisites:** Python 3.9+
2. **Install Dependencies:**
   ```bash
   cd backend
   pip install -r requirements.txt
   ```
   *(Note: For ML capabilities, ensure `lightgbm` is installed. The system gracefully falls back to heuristics if it is missing).*
3. **Configuration:**
   Copy `.env.example` to `.env` and add your API keys.
   ```bash
   cp .env.example .env
   ```
4. **Run the Server:**
   ```bash
   python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```

## Core API Endpoints

### `POST /api/v1/score_batch`
The primary endpoint called by the Chrome Extension.
- **Payload:** `{"urls": ["https://example.com"]}`
- **Response:**
  ```json
  {
    "verdicts": [
      {
        "url": "https://example.com",
        "state": "SAFE",
        "score": 0.1,
        "confidence": 0.85,
        "message": "Cleared by deep heuristics"
      }
    ]
  }
  ```

### `POST /api/v1/feedback`
Receives user reports from the extension popup for False Positives. Saves to `app/data/feedback_log.json` for future model retraining.

### `GET /health`
Liveness probe for deployment infrastructure.

## Scoring Pipeline
1. **Redirect Resolution:** (`app/services/redirect_resolver.py`) Resolves shortened URLs via strict HTTP HEAD requests.
2. **Feature Extraction:** (`app/services/feature_extractor.py`) Extracts structural, lexical, and semantic features (anomaly scores, brand impersonation).
3. **ML / Heuristic Scoring:** (`app/services/scoring_engine.py`) Predicts base risk using LightGBM or rule-based additive scoring.
4. **Intel Fusion:** Checks VirusTotal/URLhaus and merges the result to produce the final `VerdictState`.
