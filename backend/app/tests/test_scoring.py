import pytest
from app.services.feature_extractor import extract_features
from app.services.scoring_engine import calculate_score
from app.core.schemas import VerdictState

def test_feature_extraction():
    features = extract_features("https://192.168.1.1/login.php")
    assert features['has_ip'] is True
    assert features['keyword_hits'] > 0

    features_benign = extract_features("https://github.com/microsoft")
    assert features_benign['has_ip'] is False
    assert features_benign['suspicious_tld'] is False
    assert features_benign['keyword_hits'] == 0

def test_scoring_logic_benign():
    features = extract_features("https://github.com/microsoft")
    score_res = calculate_score(features, {"total_hits": 0})
    assert score_res["verdict"] == VerdictState.SAFE

def test_scoring_logic_suspicious():
    features = extract_features("http://verify-account.bank.xyz/")
    score_res = calculate_score(features, {"total_hits": 0})
    assert score_res["verdict"] in (VerdictState.CHECKING, VerdictState.SUSPICIOUS)
    assert score_res["confidence"] == 0.7 # No intel hits defaults to heuristic confidence

def test_scoring_logic_intel_override():
    # Even a perfectly normal looking domain should be MALICIOUS if intel flags it
    features = extract_features("https://example.com")
    score_res = calculate_score(features, {"total_hits": 5})
    assert score_res["verdict"] == VerdictState.MALICIOUS
    assert score_res["confidence"] == 0.95
