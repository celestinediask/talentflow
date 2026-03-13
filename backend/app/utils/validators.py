import re
from typing import Optional


def validate_email(email: str) -> bool:
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return bool(re.match(pattern, email.strip()))


def validate_phone(phone: str) -> bool:
    digits = re.sub(r'\D', '', phone)
    return 7 <= len(digits) <= 15


def validate_year(year: str) -> bool:
    try:
        y = int(year)
        return 1950 <= y <= 2030
    except (ValueError, TypeError):
        return False


def validate_wpm(wpm: int) -> bool:
    return 0 < wpm <= 200


def validate_accuracy(accuracy: float) -> bool:
    return 0.0 <= accuracy <= 1.0


def clean_salary_string(salary: str) -> Optional[float]:
    """Parse salary like '12 LPA', '15lpa', '1200000' into numeric value in LPA."""
    if not salary:
        return None
    salary = salary.lower().strip()
    # Handle LPA notation
    match = re.search(r'(\d+(?:\.\d+)?)\s*(?:lpa|l|lakh)', salary)
    if match:
        return float(match.group(1))
    # Handle plain number (assume rupees, convert to LPA)
    match = re.search(r'(\d+(?:,\d+)*(?:\.\d+)?)', salary)
    if match:
        val = float(match.group(1).replace(',', ''))
        if val > 10000:  # likely in rupees
            return round(val / 100000, 2)
        return val
    return None
