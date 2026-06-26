# LinkGuard AI Evaluation Framework

This directory contains the necessary tooling to rigorously benchmark LinkGuard AI's heuristic and ML capabilities against modern malicious links. This is critical for generating quantifiable metrics (Precision, Recall, F1) for project reports, technical resumes, and continuous model improvement.

## Running the Benchmark

You must run the evaluator from the `benchmark` directory to ensure relative paths resolve correctly to the `backend/` module.

```bash
cd benchmark
python evaluate.py datasets/sample.json
```

## Creating Datasets

The benchmarking framework expects datasets in JSON format with the following schema:
```json
[
  {
    "url": "http://example.com",
    "is_malicious": 1, // 1 for True, 0 for False
    "category": "phishing" // Optional category metadata
  }
]
```

### Data Sources
To build a highly credible evaluation dataset, mix the following sources:
1. **Benign / Safe Links (50%)**: Curate random URLs from the Tranco Top 1M list. Mix in "hard" benign URLs that mention brands safely (e.g. `apple-recipes.com`).
2. **Raw Malware (15%)**: Pull a CSV dump from [URLhaus](https://urlhaus.abuse.ch/).
3. **Phishing & Spoofs (25%)**: Use feeds from OpenPhish or PhishTank. Look specifically for links with `login`, `verify`, and major brands (PayPal, Microsoft).
4. **Evasive Redirects (10%)**: Manually curate shortened links (`bit.ly`, `t.co`) that point to known scam infrastructure.

## Evaluation Metrics Explained

- **Precision:** Out of all the links LinkGuard flagged as `SUSPICIOUS` or `MALICIOUS`, what percentage were *actually* malicious? High precision means few False Positives (low user annoyance).
- **Recall:** Out of all the truly malicious links in the dataset, what percentage did LinkGuard successfully catch? High recall means few False Negatives (high safety).
- **F1 Score:** The harmonic mean of Precision and Recall. The ultimate single metric for evaluating the model.
- **Avg Latency:** The average time taken to process a URL end-to-end through feature extraction and model scoring. Vital for proving the Chrome Extension remains "low latency."

## Interpreting for the Project

When discussing this project in an interview or report, focus on the **Heuristic vs Intel** split. 
By running this benchmark with Intel APIs (VirusTotal) *disabled* (which is the default configuration in `evaluate.py`), you are actively measuring the **zero-day detection capability** of the Phase 2 LightGBM model and Brand Impersonation algorithms. Catching phishing domains before they are indexed on VirusTotal is a massive selling point of this architecture.
