import math
from urllib.parse import urlparse

def shannon_entropy(data: str) -> float:
    """Calculates the Shannon entropy of a string to detect randomness/obfuscation."""
    if not data:
        return 0.0
    entropy = 0.0
    for x in set(data):
        p_x = float(data.count(x)) / len(data)
        entropy -= p_x * math.log2(p_x)
    return entropy

def calculate_anomaly_score(raw_url: str) -> dict:
    """
    Computes a lightweight anomaly/novelty score based on structural weirdness.
    Returns a dictionary with an anomaly 'score' (0.0 to 0.4 cap) and 'reasons'.
    """
    anomaly_score = 0.0
    reasons = []
    
    try:
        url = urlparse(raw_url)
        
        # 1. High Entropy in hostname or path (DGA / Random string detection)
        # Normal english words usually have entropy < 3.5. Random strings have > 4.0
        hostname_entropy = shannon_entropy(url.hostname or "")
        if hostname_entropy > 4.0:
            anomaly_score += 0.15
            reasons.append("High entropy hostname (looks randomly generated)")
            
        # Path entropy is usually higher in benign sites due to base64 tokens, 
        # so we set a higher threshold.
        path_entropy = shannon_entropy(url.path)
        if path_entropy > 4.8:
            anomaly_score += 0.10
            reasons.append("High entropy path (looks obfuscated)")
            
        # 2. Uncommon Port Usage
        if url.port and url.port not in [80, 443]:
            anomaly_score += 0.20
            reasons.append(f"Uncommon port used ({url.port})")
            
        # 3. Special character abuse in authority component (often used to trick parsers)
        # e.g., http://google.com@evil.com
        if '@' in url.netloc:
            anomaly_score += 0.25
            reasons.append("Basic auth syntax used in URL (potential parser trick)")
            
    except Exception:
        pass
        
    return {
        "score": min(anomaly_score, 0.4), # Cap anomaly contribution to ensure it acts as a secondary signal
        "reasons": reasons
    }
