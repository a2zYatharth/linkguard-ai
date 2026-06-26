from fastapi import APIRouter
from app.core.schemas import FeedbackRequest, FeedbackResponse
import json
import os
import time

router = APIRouter()
FEEDBACK_FILE = "app/data/feedback_log.json"

@router.post("/feedback", response_model=FeedbackResponse)
async def submit_feedback(request: FeedbackRequest):
    # Basic persistence for MVP
    os.makedirs(os.path.dirname(FEEDBACK_FILE), exist_ok=True)
    
    feedback_entry = {
        "timestamp": time.time(),
        "url": request.url,
        "reported_verdict": request.reported_verdict,
        "feedback_type": request.feedback_type.value,
        "comments": request.comments
    }
    
    try:
        # Simple file append (not thread safe for high concurrency, but fine for MVP)
        data = []
        if os.path.exists(FEEDBACK_FILE):
            with open(FEEDBACK_FILE, "r") as f:
                try:
                    data = json.load(f)
                except json.JSONDecodeError:
                    pass
        data.append(feedback_entry)
        with open(FEEDBACK_FILE, "w") as f:
            json.dump(data, f, indent=2)
            
    except Exception as e:
        return FeedbackResponse(status="error", message=str(e))
        
    return FeedbackResponse(status="success", message="Feedback recorded.")
