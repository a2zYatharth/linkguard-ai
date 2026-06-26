from urllib.parse import urlparse
import re
from app.services.brand_detector import analyze_brand_impersonation
from app.services.anomaly_detector import calculate_anomaly_score

SUSPICIOUS_KEYWORDS = [
    'login', 'secure', 'verify', 'account', 'update', 'banking', 'confirm', 'password', 'auth', 'signin', 'support',
    'payment', 'kyc', 'wallet', 'refund', 'urgent', 'gift', 'prize', 'invoice', 'billing', 'customer', 'alert'
]

SUSPICIOUS_TLDS = {'xyz', 'top', 'tk', 'ml', 'ga', 'cf', 'gq', 'pw', 'cc', 'ru', 'su', 'click', 'site', 'vip', 'cam'}

SUSPICIOUS_QUERIES = ['redirect', 'url', 'next', 'return', 'goto', 'out', 'link']

def extract_features(raw_url: str) -> dict:
    """
    Backend implementation of lexical feature extraction.
    Designed to mirror Stage 1 client heuristics but with Python standard libraries.
    """
    features = {
        'suspicious_tld': False,
        'has_ip': False,
        'has_punycode': False,
        'subdomain_depth': 0,
        'keyword_hits': 0,
        'length_score': 0.0,
        'digit_ratio': 0.0,
        'hyphen_count': 0,
        'redirect_depth': 0,
        'is_shortener': False,
        'domain_mismatch': False,
        'redirect_error': False,
        'suspicious_query': False,
        'brand_impersonation': analyze_brand_impersonation(raw_url),
        'anomaly': calculate_anomaly_score(raw_url)
    }
    
    try:
        url = urlparse(raw_url)
        hostname = url.netloc.lower()
        
        parts = hostname.split('.')
        tld = parts[-1] if len(parts) > 1 else ''
        
        features['suspicious_tld'] = tld in SUSPICIOUS_TLDS
        
        ipv4_regex = re.compile(r'^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$')
        if ipv4_regex.match(hostname):
            features['has_ip'] = True
            
        if 'xn--' in hostname:
            features['has_punycode'] = True
            
        if len(parts) > 3 and not features['has_ip']:
            features['subdomain_depth'] = len(parts)
            
        url_lower = raw_url.lower()
        features['keyword_hits'] = sum(1 for kw in SUSPICIOUS_KEYWORDS if kw in url_lower)
        
        if len(raw_url) > 150:
            features['length_score'] = 0.1
        elif len(raw_url) > 100:
            features['length_score'] = 0.05
            
        digits = sum(c.isdigit() for c in hostname)
        if hostname:
            features['digit_ratio'] = digits / len(hostname)
            
        features['hyphen_count'] = hostname.count('-')
        
        # Check for open redirect / bait parameters in query string
        query_lower = url.query.lower()
        if any(f"{q}=" in query_lower for q in SUSPICIOUS_QUERIES):
            features['suspicious_query'] = True
        
    except Exception:
        pass # Return default 0s on parse failure
        
    return features

def extract_features_vector(features_dict: dict) -> list:
    """
    Converts the features dictionary into a stable, ordered numerical vector
    for LightGBM prediction.
    """
    return [
        float(features_dict.get('suspicious_tld', False)),
        float(features_dict.get('has_ip', False)),
        float(features_dict.get('has_punycode', False)),
        float(features_dict.get('subdomain_depth', 0)),
        float(features_dict.get('keyword_hits', 0)),
        float(features_dict.get('length_score', 0.0)),
        float(features_dict.get('digit_ratio', 0.0)),
        float(features_dict.get('hyphen_count', 0)),
        float(features_dict.get('redirect_depth', 0)),
        float(features_dict.get('is_shortener', False)),
        float(features_dict.get('domain_mismatch', False)),
        float(features_dict.get('redirect_error', False)),
        float(features_dict.get('suspicious_query', False)),
        float(features_dict.get('brand_impersonation', {}).get('is_impersonation', False)),
        float(features_dict.get('brand_impersonation', {}).get('typosquatting', False)),
        float(features_dict.get('brand_impersonation', {}).get('deceptive_subdomain', False)),
        float(features_dict.get('anomaly', {}).get('score', 0.0))
    ]
