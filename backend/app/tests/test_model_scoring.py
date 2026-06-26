import pytest
from app.services.scoring_engine import calculate_score
from app.services.feature_extractor import extract_features
from app.core.schemas import VerdictState

def test_fallback_scoring_mode():
    """
    Since LightGBM model doesn't exist by default in Phase 2 skeleton,
    it should cleanly fallback to the heuristic logic.
    """
    features = extract_features("https://github.com")
    result = calculate_score(features, {"total_hits": 0})
    
    assert result["verdict"] == VerdictState.SAFE
    assert result["confidence"] == 0.7  # Heuristic fallback confidence
    assert "Cleared by deep heuristics" in result["reasons"]

def test_mock_model_scoring(monkeypatch):
    """
    Mock the model instance to ensure the model path overrides heuristics.
    """
    from app.services.scoring_engine import model_instance
    
    def mock_predict(features: list):
        return 0.85 # High risk mock model score
        
    monkeypatch.setattr(model_instance, "predict", mock_predict)
    monkeypatch.setattr(model_instance, "is_loaded", True)
    
    features = extract_features("https://unknown-domain.xyz")
    result = calculate_score(features, {"total_hits": 0})
    
    assert result["verdict"] == VerdictState.SUSPICIOUS # Capped due to no intel hits
    assert result["score"] == 0.85
    assert result["confidence"] == 0.85 # Model confidence
    assert "ML Model Score: 0.85" in result["reasons"][0]
