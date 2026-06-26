import time
import json
import redis.asyncio as redis
from typing import Dict, Any, Optional
from app.core.config import settings

class CacheService:
    """
    Phase 2 Redis Cache.
    """
    def __init__(self):
        self.redis_client = redis.from_url(settings.REDIS_URL, decode_responses=True)
        
    async def get(self, key: str) -> Optional[Dict[str, Any]]:
        try:
            val = await self.redis_client.get(key)
            if not val:
                return None
            return json.loads(val)
        except Exception as e:
            print(f"[CacheService] Redis GET error: {e}")
            return None
        
    async def set(self, key: str, value: Dict[str, Any], ttl_seconds: int = settings.CACHE_TTL_SECONDS):
        try:
            # We don't necessarily need 'expiresAt' inside the JSON if Redis handles TTL natively,
            # but we keep it for consistency with the response object expected by routes_score.py
            value['expiresAt'] = time.time() + ttl_seconds
            await self.redis_client.setex(key, ttl_seconds, json.dumps(value))
        except Exception as e:
            print(f"[CacheService] Redis SET error: {e}")

# Singleton instance for router use
cache = CacheService()
