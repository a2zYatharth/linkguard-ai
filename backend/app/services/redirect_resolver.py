import httpx
from typing import Dict, Any, List
from urllib.parse import urlparse
from app.core.config import settings

KNOWN_SHORTENERS = {
    'bit.ly', 't.co', 'tinyurl.com', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'lnkd.in', 'tiny.cc'
}

async def resolve_redirects(url: str) -> Dict[str, Any]:
    """
    Safely resolves redirect chains for a URL up to a maximum depth.
    Returns the final URL, the redirect chain, and shortener detection.
    """
    chain: List[str] = [url]
    is_shortener = False
    
    try:
        parsed_original = urlparse(url)
        if parsed_original.netloc.lower() in KNOWN_SHORTENERS:
            is_shortener = True
            
        async with httpx.AsyncClient(
            follow_redirects=True, 
            max_redirects=settings.MAX_REDIRECT_DEPTH,
            timeout=settings.REDIRECT_TIMEOUT_SECONDS
        ) as client:
            
            # Using HEAD to prevent large downloads while traversing redirects
            response = await client.head(url)
            
            for history_resp in response.history:
                loc = history_resp.headers.get("Location")
                if loc:
                    chain.append(str(loc))
                
            final_url = str(response.url)
            if final_url != chain[-1]:
                chain.append(final_url)
                
            return {
                "final_url": final_url,
                "chain": chain,
                "depth": len(response.history),
                "is_shortener": is_shortener,
                "status": "success",
                "error": None
            }
            
    except httpx.TooManyRedirects:
        return {
            "final_url": chain[-1],
            "chain": chain,
            "depth": settings.MAX_REDIRECT_DEPTH,
            "is_shortener": is_shortener,
            "status": "too_many_redirects",
            "error": "Exceeded max redirect depth"
        }
    except httpx.TimeoutException:
        return {
            "final_url": chain[-1],
            "chain": chain,
            "depth": len(chain) - 1,
            "is_shortener": is_shortener,
            "status": "timeout",
            "error": "Timeout during redirect resolution"
        }
    except Exception as e:
        return {
            "final_url": chain[-1],
            "chain": chain,
            "depth": len(chain) - 1,
            "is_shortener": is_shortener,
            "status": "error",
            "error": str(e)
        }
