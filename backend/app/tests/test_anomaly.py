import pytest
from app.services.anomaly_detector import calculate_anomaly_score, shannon_entropy
from app.services.scoring_engine import calculate_score
from app.services.feature_extractor import extract_features
from app.core.schemas import VerdictState

def test_shannon_entropy():
    # A completely homogeneous string has 0 entropy
    assert shannon_entropy("aaaaaa") == 0.0
    
    # English words have low entropy
    low = shannon_entropy("google")
    assert low < 3.0
    
    # Random strings have higher entropy
    high = shannon_entropy("x9a8f2z0p1q4m7n5b")
    assert high > 3.5

def test_anomaly_score_logic():
    # 1. Normal URL
    normal = calculate_anomaly_score("https://github.com/microsoft")
    assert normal["score"] == 0.0
    
    # 2. Random DGA hostname
    dga = calculate_anomaly_score("https://x9a8f2z0p1q4m7n5b.com")
    assert dga["score"] > 0.0
    assert any("entropy" in r for r in dga["reasons"])
    
    # 3. Basic auth syntax trick
    trick = calculate_anomaly_score("http://google.com@evil.xyz")
    assert trick["score"] >= 0.25
    assert any("auth syntax" in r for r in trick["reasons"])

def test_anomaly_is_strictly_secondary():
    """
    Test requirement: "anomaly alone does not push normal URLs into MALICIOUS"
    Even if a benign URL somehow triggers an anomaly (e.g. extremely long weird path),
    without threat intel hits or other phishing heuristics, it should remain safe or low risk.
    """
    # A URL with high entropy path but otherwise benign
    url = "https://example.com/a93jfk02934jf092j34f09j234f09j234f90j234"
    features = extract_features(url)
    
    # We force an artificial anomaly score of 0.4 (the maximum cap) to test the engine's resilience
    features["anomaly"] = {"score": 0.4, "reasons": ["Test anomaly maxed out"]}
    
    # Intel = 0 hits
    result = calculate_score(features, {"total_hits": 0})
    
    # The anomaly maxes out at 0.4.
    # Base risk should be 0.4 + other minor features.
    # It must NOT be MALICIOUS (which requires Threat Intel).
    # It should likely fall in LOW_RISK or SUSPICIOUS max.
    assert result["verdict"] != VerdictState.MALICIOUS
    
    # For a purely benign domain with max anomaly (0.4), the score is exactly 0.4, which is LOW_RISK
    assert result["verdict"] in [VerdictState.LOW_RISK, VerdictState.SUSPICIOUS]
    assert "Test anomaly maxed out" in result["reasons"]
