from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "LinkGuard AI Backend"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"

    # Threat Intel Configuration
    VT_API_KEY: str = "" # To be provided in .env later
    
    # Cache settings
    CACHE_TTL_SECONDS: int = 86400 # 24 hours caching for verdicts
    REDIS_URL: str = "redis://localhost:6379/0"

    # Redirect Resolution Configuration
    MAX_REDIRECT_DEPTH: int = 5
    REDIRECT_TIMEOUT_SECONDS: float = 2.0
    
    # ML Model Config
    MODEL_PATH: str = "app/models/lightgbm_phishing_model.txt"

    class Config:
        case_sensitive = True
        env_file = ".env"
        extra = "ignore"

settings = Settings()
