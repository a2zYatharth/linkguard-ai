from urllib.parse import urlparse, urlunparse

def normalize_url(raw_url: str) -> str | None:
    """
    Normalizes URLs on the backend using the identical rules as the extension:
    - Removes fragments
    - Trims whitespace
    - Validates scheme
    - Strips trailing slash
    """
    try:
        trimmed = raw_url.strip()
        if not trimmed:
            return None
            
        if trimmed.startswith(('javascript:', 'mailto:', 'tel:')):
            return None
            
        parsed = urlparse(trimmed)
        
        if parsed.scheme not in ('http', 'https'):
            return None
            
        # Remove fragment
        parsed = parsed._replace(fragment='')
        
        # Lowercase hostname/netloc
        if parsed.netloc:
            parsed = parsed._replace(netloc=parsed.netloc.lower())
            
        normalized = urlunparse(parsed)
        
        # Remove trailing slash for strict matching with client
        if normalized.endswith('/'):
            normalized = normalized[:-1]
            
        return normalized
    except Exception:
        return None
