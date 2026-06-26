import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.schemas import VerdictState

client = TestClient(app)

def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"

def test_score_batch_integration():
    response = client.post("/api/v1/score_batch", json={
        "urls": [
            "https://github.com",
            "http://phish.com/login",
            "https://unknown-domain.com/"
        ]
    })
    
    assert response.status_code == 200
    data = response.json()
    assert len(data["verdicts"]) == 3
    
    # Check that metadata instrumentation is present
    assert "processing_time_ms" in data["metadata"]
    assert "cached_hits" in data["metadata"]
    
    # Validate expected mock results based on the routes_score.py logic
    states = [v["state"] for v in data["verdicts"]]
    assert VerdictState.SAFE in states
    assert VerdictState.MALICIOUS in states
