import random
from typing import Dict, Any, Tuple

TYPING_SAMPLES = [
    "The quick brown fox jumps over the lazy dog near the river bank on a sunny afternoon in the park.",
    "Effective communication is the cornerstone of every successful professional relationship in the workplace.",
    "Technology continues to reshape the modern workplace with innovative tools and streamlined processes.",
    "Data-driven decision making helps organizations achieve better outcomes and sustainable long-term results.",
    "Collaboration between cross-functional teams leads to creative solutions and improved overall productivity.",
    "Strategic planning and consistent execution are essential skills for any growth-oriented business professional.",
]


class TypingService:
    def get_sample_text(self) -> str:
        return random.choice(TYPING_SAMPLES)

    def validate_result(self, wpm: int, accuracy: float) -> Tuple[bool, Dict[str, Any]]:
        issues = []
        if not (0 < wpm <= 200):
            issues.append(f"WPM {wpm} out of valid range (1-200)")
        if not (0.0 <= accuracy <= 1.0):
            issues.append(f"Accuracy {accuracy} out of valid range (0-1)")
        return len(issues) == 0, {"wpm": wpm, "accuracy": accuracy, "issues": issues}

    def score_typing(self, wpm: int, accuracy: float) -> float:
        if wpm <= 0 or accuracy <= 0:
            return 0.0
        if wpm >= 60:
            wpm_score = 3.0
        elif wpm >= 45:
            wpm_score = 2.5
        elif wpm >= 30:
            wpm_score = 2.0
        elif wpm >= 20:
            wpm_score = 1.0
        else:
            wpm_score = 0.5
        acc_score = min(2.0, accuracy * 2.0)
        return round(wpm_score + acc_score, 2)


typing_service = TypingService()
