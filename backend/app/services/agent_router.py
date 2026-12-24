import re

FRAME_COLORS = [
    "black", "gold", "silver", "brown", "tortoise", "rose", "clear",
    "gunmetal", "amber",
]
FRAME_SHAPES = ["round", "square", "rectangle", "oval", "cat_eye", "aviator"]
CATEGORIES = ["sunglasses", "eyeglasses", "accessories"]
COLOR_ALIASES = {
    "black": ("کالا", "کالی", "سیاہ", "kala", "kali"),
    "gold": ("سنہری", "گولڈ", "sunehri"),
    "silver": ("چاندی", "سلور", "chandi"),
    "brown": ("بھورا", "بھوری", "bhoora", "bhura"),
    "clear": ("شفاف", "clear"),
}
SHAPE_ALIASES = {
    "round": ("گول",),
    "square": ("چوکور", "مربع"),
    "rectangle": ("مستطیل",),
    "oval": ("اوول",),
    "aviator": ("ایوی ایٹر", "aviator"),
    "cat_eye": ("کیٹ آئی", "cat eye"),
}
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
    r"(?:میرا|میرے).{0,15}آرڈر",
    r"آرڈر.{0,15}(?:کہاں|حالت|اسٹیٹس|پہنچا)",
    r"\border.{0,20}(?:kahan|status|pohanch)",
]
RETURN_POLICY_PATTERNS = [
    r"\breturn\b", r"\brefund\b", r"\bpolicy\b", r"واپسی", r"واپس",
    r"ریفنڈ", r"\b(wapis|wapasi|refund)\b",
]
RECOMMEND_PATTERNS = [
    r"\brecommend\b", r"\bsuggest\b", r"\bwhat should i (get|buy|wear)\b",
    r"مشورہ", r"تجویز", r"کون\s*سا", r"کون\s*سی",
    r"\b(sujhao|suggest|konsa|konsi)\b",
]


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
        if color in text or any(
            alias in text for alias in COLOR_ALIASES.get(color, ())
        ):
            filters["frame_color"] = color
            break

    for shape in FRAME_SHAPES:
        shape_word = shape.replace("_", "-")
        if (
            shape in text
            or shape_word in text
            or any(alias in text for alias in SHAPE_ALIASES.get(shape, ()))
        ):
            filters["frame_shape"] = shape
            break

    for category in CATEGORIES:
        aliases = {
            "sunglasses": ("دھوپ کا چشمہ", "سن گلاسز", "sunglass"),
            "eyeglasses": ("چشمہ", "عینک", "glasses", "frames"),
        }
        if (
            category in text
            or category[:-1] in text
            or any(alias in text for alias in aliases.get(category, ()))
        ):
            filters["category"] = category
            break

    for word, gender in GENDER_WORDS.items():
        if re.search(rf"\b{word}\b", text):
            filters["gender"] = gender
            break

    if "women" not in filters.get("gender", "") and any(
        word in text for word in ("خواتین", "عورت", "women")
    ):
        filters["gender"] = "women"
    elif any(word in text for word in ("مرد", "مردوں", "men")):
        filters["gender"] = "men"

    price_match = re.search(
        r"(?:under|below|less than|<)\s*\$?(\d+)|(\d+)\s*(?:سے کم|سے نیچے)",
        text,
    )
    if price_match:
        filters["price_max"] = float(price_match.group(1) or price_match.group(2))

    price_over_match = re.search(
        r"(?:over|above|more than|>)\s*\$?(\d+)|(\d+)\s*(?:سے زیادہ|سے اوپر)",
        text,
    )
    if price_over_match:
        filters["price_min"] = float(
            price_over_match.group(1) or price_over_match.group(2)
        )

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
