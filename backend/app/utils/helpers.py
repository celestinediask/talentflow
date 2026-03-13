import json
import re
from typing import Any, Dict, List, Optional


def safe_json_loads(value: Optional[str], default: Any = None) -> Any:
    if not value:
        return default
    try:
        return json.loads(value)
    except (json.JSONDecodeError, TypeError):
        return default


def safe_json_dumps(value: Any) -> str:
    try:
        return json.dumps(value)
    except (TypeError, ValueError):
        return "{}"


def slugify(text: str) -> str:
    text = text.lower().strip()
    text = re.sub(r'[^\w\s-]', '', text)
    text = re.sub(r'[\s_-]+', '-', text)
    return text.strip('-')


def paginate(query, page: int, per_page: int):
    total = query.count()
    items = query.offset((page - 1) * per_page).limit(per_page).all()
    pages = (total + per_page - 1) // per_page
    return items, total, pages


def extract_years_from_text(text: str) -> Optional[float]:
    """Extract years of experience from text like '5 years', '3.5 yrs'."""
    match = re.search(r'(\d+(?:\.\d+)?)\s*(?:years?|yrs?)', text.lower())
    if match:
        return float(match.group(1))
    # Just a number
    match = re.search(r'^(\d+(?:\.\d+)?)$', text.strip())
    if match:
        return float(match.group(1))
    return None
