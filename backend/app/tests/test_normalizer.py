import pytest
from app.services.normalizer import normalize_url

def test_normalize_basic():
    assert normalize_url("https://example.com/") == "https://example.com"
    assert normalize_url("http://EXAMPLE.com/path#fragment") == "http://example.com/path"

def test_normalize_invalid():
    assert normalize_url("javascript:alert(1)") is None
    assert normalize_url("mailto:test@test.com") is None
    assert normalize_url("not_a_url") is None

def test_normalize_whitespace():
    assert normalize_url("  https://example.com/  ") == "https://example.com"
