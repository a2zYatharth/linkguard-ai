import sys
import os
import time
import json
import asyncio

# Ensure app is in path so we can import backend services
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'backend')))

from app.services.feature_extractor import extract_features
from app.services.scoring_engine import calculate_score
from app.services.redirect_resolver import resolve_redirects
from benchmark.metrics import calculate_metrics

async def evaluate_url(url: str):
    start = time.time()
    
    # 1. Resolve redirects safely
    redirect_info = await resolve_redirects(url)
    final_url = redirect_info["final_url"]
    
    # 2. Extract heuristics and brand signals
    features = extract_features(final_url)
    
    # Inject redirect features
    features["redirect_depth"] = redirect_info["depth"]
    features["is_shortener"] = redirect_info["is_shortener"]
    features["redirect_error"] = redirect_info["error"] is not None
    
    # 3. Intel Check (Mocked for pure heuristic benchmarking to prevent API rate limits)
    # In a full run, you could replace this with `await gather_threat_intel(final_url)`
    intel = {"total_hits": 0}
    
    # 4. Score Generation
    result = calculate_score(features, intel)
    
    latency = time.time() - start
    return result, latency

async def run_benchmark(dataset_path: str):
    if not os.path.exists(dataset_path):
        print(f"Dataset {dataset_path} not found.")
        return
        
    with open(dataset_path, "r") as f:
        data = json.load(f)
        
    y_true = []
    y_pred = []
    latencies = []
    
    print(f"Running benchmark on {len(data)} URLs...")
    for item in data:
        url = item['url']
        is_malicious = item['is_malicious'] # 1 or 0
        
        result, latency = await evaluate_url(url)
        
        # We consider SUSPICIOUS or MALICIOUS as a "Flagged" event (1).
        # SAFE and LOW_RISK are considered benign (0) in a strict binary evaluation.
        verdict = result.get('verdict')
        # Handle string or Enum
        verdict_str = verdict.value if hasattr(verdict, 'value') else str(verdict)
        
        is_flagged = 1 if verdict_str in ['SUSPICIOUS', 'MALICIOUS'] else 0
        
        y_true.append(is_malicious)
        y_pred.append(is_flagged)
        latencies.append(latency)
        
    metrics = calculate_metrics(y_true, y_pred)
    avg_latency = sum(latencies) / len(latencies) * 1000 if latencies else 0
    
    print("\n--- Benchmark Results ---")
    print(f"Precision: {metrics['precision']:.4f}")
    print(f"Recall:    {metrics['recall']:.4f}")
    print(f"F1 Score:  {metrics['f1_score']:.4f}")
    print(f"FPR:       {metrics['false_positive_rate']:.4f}")
    print(f"Avg Latency: {avg_latency:.2f} ms")
    print(f"Confusion Matrix: TP={metrics['tp']}, TN={metrics['tn']}, FP={metrics['fp']}, FN={metrics['fn']}")

if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1:
        asyncio.run(run_benchmark(sys.argv[1]))
    else:
        print("Usage: python evaluate.py datasets/sample.json")
