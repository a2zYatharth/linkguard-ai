from fastapi import APIRouter
from app.core.schemas import ScoreBatchRequest, ScoreBatchResponse, LinkVerdict, VerdictState
from app.services.normalizer import normalize_url
from app.services.cache_service import cache
from app.services.feature_extractor import extract_features
from app.services.threat_intel import gather_threat_intel
from app.services.scoring_engine import calculate_score
from app.services.redirect_resolver import resolve_redirects
from urllib.parse import urlparse
import time

router = APIRouter()

@router.post("/score_batch", response_model=ScoreBatchResponse)
async def score_batch(request: ScoreBatchRequest):
    start_time = time.time()
    verdicts = []
    cached_hits = 0
    
    for raw_url in request.urls:
        normalized = normalize_url(raw_url)
        if not normalized:
            verdicts.append(LinkVerdict(url=raw_url, state=VerdictState.ERROR, message="Invalid URL"))
            continue
            
        # 1. Check Global Cache
        cached_result = await cache.get(normalized)
        if cached_result:
            verdicts.append(LinkVerdict(
                url=normalized, 
                state=cached_result["verdict"], 
                score=cached_result["score"], 
                message=cached_result["message"],
                expiresAt=cached_result.get("expiresAt")
            ))
            cached_hits += 1
            continue

        # 1.5 Async Redirect Resolution
        redirect_info = await resolve_redirects(normalized)
        final_url = redirect_info["final_url"]

        # 2. Extract Features (on the final URL)
        features = extract_features(final_url)
        
        # Merge Redirect Features
        features["redirect_depth"] = redirect_info["depth"]
        features["is_shortener"] = redirect_info["is_shortener"]
        features["redirect_error"] = redirect_info["error"] is not None
        
        orig_netloc = urlparse(normalized).netloc.lower()
        final_netloc = urlparse(final_url).netloc.lower()
        features["domain_mismatch"] = (redirect_info["depth"] > 0) and (orig_netloc != final_netloc)
        
        # 3. Async Threat Intel API (VT / URLhaus) on Final URL
        intel = await gather_threat_intel(final_url)
        
        # 4. Calculate Final Score & Verdict
        result = calculate_score(features, intel)
        message_str = ", ".join(result["reasons"]) if result["reasons"] else "Cleared by deep heuristics"
        
        # 5. Store in Global Cache
        from app.core.config import settings
        expires_at = time.time() + settings.CACHE_TTL_SECONDS
        
        await cache.set(normalized, {
            "verdict": result["verdict"],
            "score": result["score"],
            "message": message_str,
            "expiresAt": expires_at
        })
        
        # Append to batch response
        verdicts.append(LinkVerdict(
            url=normalized,
            state=result["verdict"],
            score=result["score"],
            message=message_str,
            expiresAt=expires_at
        ))

    process_time_ms = round((time.time() - start_time) * 1000, 2)
    
    return ScoreBatchResponse(
        verdicts=verdicts,
        metadata={
            "processing_time_ms": process_time_ms,
            "cached_hits": cached_hits
        }
    )
