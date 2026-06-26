import pytest
from app.services.brand_detector import analyze_brand_impersonation, levenshtein_distance

def test_levenshtein():
    assert levenshtein_distance("paypal", "paypa1") == 1
    assert levenshtein_distance("microsoft", "microsft") == 1
    assert levenshtein_distance("apple", "apple") == 0

def test_benign_brand_domain():
    res = analyze_brand_impersonation("https://www.paypal.com/login")
    assert res['is_impersonation'] is False

def test_deceptive_subdomain():
    res = analyze_brand_impersonation("http://paypal.com.secure-login.xyz/")
    assert res['is_impersonation'] is True
    assert res['deceptive_subdomain'] is True
    assert res['impersonated_brand'] == 'paypal'

def test_typosquatting():
    res = analyze_brand_impersonation("https://www.paypa1.com/")
    assert res['is_impersonation'] is True
    assert res['typosquatting'] is True
    assert res['impersonated_brand'] == 'paypal'

def test_brand_with_keyword():
    res = analyze_brand_impersonation("https://apple-verify-account.com/")
    assert res['is_impersonation'] is True
    assert any("keyword" in reason for reason in res['impersonation_reasons'])

def test_benign_mentions():
    res = analyze_brand_impersonation("https://my-favorite-apple-recipes.com/")
    assert res['is_impersonation'] is False
