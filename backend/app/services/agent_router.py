import re

FRAME_COLORS = [
    "black", "gold", "silver", "brown", "tortoise", "rose", "clear",
    "gunmetal", "amber",
]
FRAME_SHAPES = ["round", "square", "rectangle", "oval", "cat_eye", "aviator"]
CATEGORIES = ["sunglasses", "eyeglasses", "accessories"]
GENDER_WORDS = {
    "men": "men", "man": "men", "male": "men",
    "women": "women", "woman": "women", "female": "women",
    "unisex": "unisex",
}

ORDER_STATUS_PATTERNS = [
    r"\bwhere.{0,15}(my )?order\b",
    r"\border.{0,20}status\b",
    r"\bstatus.{0,20}order\b",
    r"\btrack(ing)?\b.*\border\b",
    r"\bhas my order shipped\b",
]
RETURN_POLICY_PATTERNS = [r"\breturn\b", r"\brefund\b", r"\bpolicy\b"]
RECOMMEND_PATTERNS = [r"\brecommend\b", r"\bsuggest\b", r"\bwhat should i (get|buy|wear)\b"]


def extract_search_filters(message: str) -> dict:
    """
    Smart Search: converts free text like
    'I want simple black glasses under $50 for a round face'
    into structured filters, deterministically (regex/keyword matching)
    rather than trusting a small local LLM's free-form tool-calling, per
    the architecture review's router-assisted agent design.
    """
    text = message.lower()
    filters: dict = {}

    for color in FRAME_COLORS:
        if color in text:
            filters["frame_color"] = color
            break

    for shape in FRAME_SHAPES:
        shape_word = shape.replace("_", "-")
        if shape in text or shape_word in text:
            filters["frame_shape"] = shape
            break

    for category in CATEGORIES:
        if category in text or category[:-1] in text:  # "sunglass" etc.
            filters["category"] = category
            break

    for word, gender in GENDER_WORDS.items():
        if re.search(rf"\b{word}\b", text):
            filters["gender"] = gender
            break

    price_match = re.search(r"(?:under|below|less than|<)\s*\$?(\d+)", text)
    if price_match:
        filters["price_max"] = float(price_match.group(1))

    price_over_match = re.search(r"(?:over|above|more than|>)\s*\$?(\d+)", text)
    if price_over_match:
        filters["price_min"] = float(price_over_match.group(1))

    return filters


def classify_intent(message: str) -> str:
    """
    Returns one of: 'order_status' | 'return_policy' | 'recommend' | 'search'
    'search' is the default — matches the spec's example query pattern.
    """
    text = message.lower()

    for pattern in ORDER_STATUS_PATTERNS:
        if re.search(pattern, text):
            return "order_status"

    for pattern in RETURN_POLICY_PATTERNS:
        if re.search(pattern, text):
            return "return_policy"

    for pattern in RECOMMEND_PATTERNS:
        if re.search(pattern, text):
            return "recommend"

    return "search"
