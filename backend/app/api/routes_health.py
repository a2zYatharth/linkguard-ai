from fastapi import APIRouter

router = APIRouter()

@router.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "LinkGuard AI Backend",
        "message": "System is operational"
    }
