from urllib.parse import urlparse
from typing import Dict, Any

# A subset of highly targeted brands for MVP
TARGET_BRANDS = {
    'paypal', 'apple', 'microsoft', 'google', 'amazon', 
    'netflix', 'facebook', 'chase', 'wellsfargo', 'bankofamerica',
    'instagram', 'linkedin', 'twitter', 'github'
}

# Suspicious keywords often combined with brands
PHISHING_KEYWORDS = {
    'login', 'secure', 'verify', 'account', 'update', 'banking', 
    'confirm', 'password', 'auth', 'signin', 'support', 'recovery',
    'service', 'help'
}

def levenshtein_distance(s1: str, s2: str) -> int:
    """Computes the Levenshtein distance between two strings."""
    if len(s1) < len(s2):
        return levenshtein_distance(s2, s1)
    if len(s2) == 0:
        return len(s1)
    previous_row = range(len(s2) + 1)
    for i, c1 in enumerate(s1):
        current_row = [i + 1]
        for j, c2 in enumerate(s2):
            insertions = previous_row[j + 1] + 1
            deletions = current_row[j] + 1
            substitutions = previous_row[j] + (c1 != c2)
            current_row.append(min(insertions, deletions, substitutions))
        previous_row = current_row
    return previous_row[-1]

def analyze_brand_impersonation(url: str) -> Dict[str, Any]:
    """
    Detects brand impersonation heuristics:
    - Deceptive subdomains (e.g., paypal.secure-login.com)
    - Typosquatting (e.g., paypa1.com)
    - Brand + keyword SLDs (e.g., apple-verify.com)
    """
    result = {
        'is_impersonation': False,
        'impersonation_reasons': [],
        'impersonated_brand': None,
        'typosquatting': False,
        'deceptive_subdomain': False
    }
    
    try:
        parsed = urlparse(url)
        hostname = parsed.netloc.lower()
        if not hostname:
            return result
            
        parts = hostname.split('.')
        # Basic domain extraction: assume last two parts are SLD.TLD (e.g. example.com)
        if len(parts) >= 2:
            sld = parts[-2]
            subdomains = parts[:-2]
        else:
            sld = parts[0]
            subdomains = []

        for brand in TARGET_BRANDS:
            # If the actual SLD is the exact brand, we assume it's legit for now
            # (e.g., paypal.com, blog.paypal.com)
            if sld == brand:
                continue 
                
            # 1. Deceptive Subdomain: Brand name in subdomain, but SLD is not the brand
            for sub in subdomains:
                if brand in sub:
                    result['is_impersonation'] = True
                    result['deceptive_subdomain'] = True
                    result['impersonated_brand'] = brand
                    result['impersonation_reasons'].append(f"Brand '{brand}' found in deceptive subdomain")
                    break
                    
            # 2. Typosquatting / Lookalike in SLD
            # Only apply if SLD length is reasonable and it's not the exact brand
            if len(sld) > 4 and brand != sld:
                dist = levenshtein_distance(sld, brand)
                # Distance 1 for short brands, up to 2 for longer brands
                max_dist = 1 if len(brand) <= 6 else 2
                
                # Exclude if the SLD just contains the brand with a keyword (handled below)
                if dist <= max_dist and brand not in sld:
                    result['is_impersonation'] = True
                    result['typosquatting'] = True
                    result['impersonated_brand'] = brand
                    result['impersonation_reasons'].append(f"Typosquatting of '{brand}' (SLD: '{sld}')")
                    
            # 3. Brand + Phishing Keyword in SLD
            if brand in sld and brand != sld:
                for kw in PHISHING_KEYWORDS:
                    if kw in sld:
                        result['is_impersonation'] = True
                        result['impersonated_brand'] = brand
                        result['impersonation_reasons'].append(f"Brand '{brand}' combined with suspicious keyword '{kw}'")
                        break
                        
    except Exception:
        pass
        
    return result
