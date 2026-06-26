from app.core.schemas import VerdictState
from app.models.model_loader import model_instance
from app.services.feature_extractor import extract_features_vector

def _calculate_heuristic_score(features: dict) -> dict:
    """Fallback logic used when ML model is missing or fails."""
    base_risk = 0.0
    reasons = []
    
    if features.get('suspicious_tld'):
        base_risk += 0.3
        reasons.append("Suspicious TLD")
        
    if features.get('has_ip'):
        base_risk += 0.4
        reasons.append("IP Address Hostname")
        
    if features.get('has_punycode'):
        base_risk += 0.35
        reasons.append("Punycode Detected")
        
    if features.get('subdomain_depth', 0) > 3:
        base_risk += 0.15
        reasons.append(f"Deep Subdomains ({features.get('subdomain_depth')})")
        
    if features.get('keyword_hits', 0) > 0:
        hits = features.get('keyword_hits')
        base_risk += min(hits * 0.15, 0.45)
        reasons.append(f"Social Engineering / Bait Keywords ({hits})")
        
    if features.get('suspicious_query'):
        base_risk += 0.3
        reasons.append("Suspicious Query Parameter (Redirect/Bait Risk)")
        
    base_risk += features.get('length_score', 0.0)
    
    if features.get('digit_ratio', 0.0) > 0.3:
        base_risk += 0.2
        reasons.append("High Digit Ratio")
        
    if features.get('hyphen_count', 0) >= 3:
        base_risk += 0.15
        reasons.append("Multiple Hyphens")
        
    # Redirect Risks
    if features.get('is_shortener'):
        base_risk += 0.2
        reasons.append("Known URL Shortener")
        
    if features.get('redirect_depth', 0) > 2:
        base_risk += 0.15
        reasons.append(f"Deep Redirect Chain ({features['redirect_depth']})")
        
    if features.get('domain_mismatch'):
        base_risk += 0.25
        reasons.append("Cross-Domain Redirect")
        
    # Brand Impersonation Risks
    brand_info = features.get('brand_impersonation', {})
    if brand_info.get('is_impersonation'):
        base_risk += 0.4
        reasons.extend(brand_info.get('impersonation_reasons', []))
        
    # Anomaly Boost (Secondary Signal)
    anomaly_data = features.get('anomaly', {})
    anomaly_score = anomaly_data.get('score', 0.0)
    if anomaly_score > 0:
        base_risk += anomaly_score
        reasons.extend(anomaly_data.get('reasons', []))
        
    # Cap base ML/heuristic risk at 0.95
    base_risk = min(base_risk, 0.95)
    return {"base_risk": base_risk, "reasons": reasons}

def calculate_score(features: dict, intel: dict) -> dict:
    """
    Combines ML Model (or Heuristic Fallback) with Threat Intel hits.
    Returns the final verdict, confidence, and human-readable reasoning.
    """
    reasons = []
    
    # ---------------------------------
    # ML Model vs Heuristic Fallback
    # ---------------------------------
    feature_vector = extract_features_vector(features)
    model_score = model_instance.predict(feature_vector)
    
    if model_score is not None:
        base_risk = min(model_score, 0.95)
        reasons.append(f"ML Model Score: {base_risk:.2f}")
        is_model = True
    else:
        # Fallback to heuristics if model is missing
        h_res = _calculate_heuristic_score(features)
        base_risk = h_res["base_risk"]
        reasons.extend(h_res["reasons"])
        if not h_res["reasons"]:
            reasons.append("Cleared by deep heuristics")
        is_model = False
        
    # ---------------------------------
    # Threat Intel Fusion (Overrides)
    # ---------------------------------
    intel_hits = intel.get("total_hits", 0)
    confidence = 0.85 if is_model else 0.5 
    
    if features.get('redirect_error'):
        # If redirect crashed/timed-out, degrade confidence
        confidence = min(confidence, 0.4)
        reasons.append("Redirect Resolution Failed")
    
    if intel_hits > 0:
        # High confidence malicious hit
        final_score = min(1.0, base_risk + 0.5 + (intel_hits * 0.1))
        reasons.append(f"Threat Intel Matches: {intel_hits}")
        confidence = 0.95
    else:
        # No intel hits, relying purely on model or heuristics
        final_score = base_risk
        if not is_model:
            confidence = 0.7 
        
    # ---------------------------------
    # Verdict Mapping
    # ---------------------------------
    if intel_hits > 0:
        # We reserve MALICIOUS solely for URLs with active threat intel hits
        verdict = VerdictState.MALICIOUS
    else:
        if final_score <= 0.20:
            verdict = VerdictState.SAFE
        elif final_score <= 0.40:
            verdict = VerdictState.LOW_RISK
        else:
            # Without strong threat intel evidence, highly anomalous URLs 
            # are capped at SUSPICIOUS to prevent breaking user navigation.
            verdict = VerdictState.SUSPICIOUS
            
    return {
        "verdict": verdict,
        "score": final_score,
        "confidence": confidence,
        "reasons": reasons
    }
