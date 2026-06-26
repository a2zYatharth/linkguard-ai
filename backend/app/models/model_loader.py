import os
from typing import Optional
from app.core.config import settings

class LightGBMModel:
    def __init__(self, model_path: str):
        self.model = None
        self.is_loaded = False
        try:
            import lightgbm as lgb
            if os.path.exists(model_path):
                self.model = lgb.Booster(model_file=model_path)
                self.is_loaded = True
            else:
                print(f"[LinkGuard] Model file not found at {model_path}. Running in heuristic fallback mode.")
        except ImportError:
            print("[LinkGuard] LightGBM not installed. Running in heuristic fallback mode.")
            
    def predict(self, features: list) -> Optional[float]:
        """
        Returns a probability score between 0.0 and 1.0 if the model is loaded.
        Returns None if the model is unavailable (triggering fallback).
        """
        if not self.is_loaded or self.model is None:
            return None
            
        try:
            # Predict expects a 2D array: e.g. [[feat1, feat2, ...]]
            # LightGBM handles nested lists natively (no numpy required)
            preds = self.model.predict([features])
            return float(preds[0])
        except Exception as e:
            print(f"[LinkGuard] Model prediction failed: {e}")
            return None

# Singleton instance
model_instance = LightGBMModel(settings.MODEL_PATH)
