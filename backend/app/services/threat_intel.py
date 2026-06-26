import httpx
import asyncio
from app.core.config import settings
from typing import Dict

async def check_virustotal(url: str) -> Dict:
    """Wrapper for VirusTotal API. Mocks the network call for Phase 1 testing."""
    if not settings.VT_API_KEY:
        # Mock behavior for testing if no key is provided
        await asyncio.sleep(0.1) # Simulate API latency
        if "phish" in url or "malware" in url:
            return {"hits": 5, "status": "mock_success"}
        return {"hits": 0, "status": "mock_success"}
        
    # Future Implementation Example:
    # async with httpx.AsyncClient() as client:
    #     headers = {"x-apikey": settings.VT_API_KEY}
    #     response = await client.post("https://www.virustotal.com/api/v3/urls", data={"url": url}, headers=headers)
    #     ... parse response ...

    return {"hits": 0, "status": "not_implemented"}

async def check_urlhaus(url: str) -> Dict:
    """Wrapper for URLhaus API. Mocks the network call for Phase 1 testing."""
    await asyncio.sleep(0.1)
    if "urlhaus-test" in url:
        return {"hits": 1, "status": "mock_success"}
    return {"hits": 0, "status": "mock_success"}

async def gather_threat_intel(url: str) -> Dict:
    """
    Executes multiple threat intel queries concurrently.
    Enforces an 800ms timeout budget as per the architecture build document.
    """
    try:
        vt_task = check_virustotal(url)
        uh_task = check_urlhaus(url)
        
        # Gather concurrently with strict timeout
        results = await asyncio.wait_for(
            asyncio.gather(vt_task, uh_task, return_exceptions=True),
            timeout=0.8
        )
        
        vt_res = results[0] if not isinstance(results[0], Exception) else {"hits": 0, "status": "timeout"}
        uh_res = results[1] if not isinstance(results[1], Exception) else {"hits": 0, "status": "timeout"}
        
        total_hits = vt_res.get("hits", 0) + uh_res.get("hits", 0)
        
        return {
            "total_hits": total_hits,
            "vt_status": vt_res.get("status"),
            "uh_status": uh_res.get("status")
        }
    except asyncio.TimeoutError:
        # Graceful fallback: assume 0 hits but flag the timeout
        return {"total_hits": 0, "status": "timeout_budget_exceeded"}
