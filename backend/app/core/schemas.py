from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from enum import Enum

class VerdictState(str, Enum):
    SAFE = "SAFE"
    LOW_RISK = "LOW_RISK"
    CHECKING = "CHECKING"
    SUSPICIOUS = "SUSPICIOUS"
    MALICIOUS = "MALICIOUS"
    UNKNOWN = "UNKNOWN"
    ERROR = "ERROR"

class ScoreBatchRequest(BaseModel):
    urls: List[str]

class Explanations(BaseModel):
    human: List[str]
    technical: List[str]

class Diagnostics(BaseModel):
    latency_ms: int
    feature_vector: List[float]
    shap_values: List[float]

class TimelineEvent(BaseModel):
    stage: str
    url: Optional[str] = None
    reason: Optional[str] = None

class LinkVerdict(BaseModel):
    url: str
    state: VerdictState
    score: Optional[float] = None
    confidence: Optional[float] = None
    message: Optional[str] = None
    expiresAt: Optional[float] = None
    explanations: Optional[Explanations] = None
    diagnostics: Optional[Diagnostics] = None
    timeline: Optional[List[TimelineEvent]] = None

class ScoreBatchResponse(BaseModel):
    verdicts: List[LinkVerdict]
    metadata: Optional[Dict[str, Any]] = None

class FeedbackType(str, Enum):
    FALSE_POSITIVE = "FALSE_POSITIVE"
    FALSE_NEGATIVE = "FALSE_NEGATIVE"
    MARK_SAFE = "MARK_SAFE"

class FeedbackRequest(BaseModel):
    url: str
    reported_verdict: str
    feedback_type: FeedbackType
    comments: Optional[str] = None
    
class FeedbackResponse(BaseModel):
    status: str
    message: str
