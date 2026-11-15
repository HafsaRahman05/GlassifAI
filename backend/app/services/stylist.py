FaceShape = str  # "oval" | "round" | "square" | "heart" | "oblong"
FrameShape = str  # "round" | "square" | "rectangle" | "oval" | "cat_eye" | "aviator"
WidthCategory = str  # "narrow" | "medium" | "wide"

# Well-established styling heuristic: frames that contrast with the face's
# natural shape tend to be the most flattering (e.g. angular frames on a
# round face), while frames that repeat the face's shape tend to be the
# least. This is presented to the user as a recommendation, never an
# objective guarantee, per the spec's honesty requirement (Section 9).
SHAPE_COMPATIBILITY: dict[FaceShape, dict[FrameShape, str]] = {
    "round": {
        "square": "High", "rectangle": "High", "cat_eye": "High",
        "aviator": "Medium", "oval": "Medium", "round": "Low",
    },
    "oval": {
        "aviator": "High", "square": "High", "cat_eye": "High",
        "rectangle": "Medium", "round": "Medium", "oval": "Medium",
    },
    "square": {
        "round": "High", "oval": "High", "cat_eye": "High",
        "aviator": "Medium", "rectangle": "Low", "square": "Low",
    },
    "heart": {
        "cat_eye": "High", "oval": "High", "round": "Medium",
        "aviator": "Medium", "rectangle": "Medium", "square": "Low",
    },
    "oblong": {
        "round": "High", "square": "High", "aviator": "Medium",
        "cat_eye": "Medium", "oval": "Medium", "rectangle": "Low",
    },
}

_LEVELS = ["Low", "Medium", "High"]


def _downgrade(level: str) -> str:
    idx = _LEVELS.index(level)
    return _LEVELS[max(idx - 1, 0)]


def compute_compatibility(
    face_shape: FaceShape,
    face_width: WidthCategory,
    frame_shape: FrameShape,
    frame_width: WidthCategory,
) -> dict:
    """
    Pure, deterministic recommendation logic (no LLM). Combines a
    shape-contrast heuristic with a simple width-match check, and returns
    the compatibility level plus the raw facts an LLM (or a template) can
    turn into an explanation — the LLM never decides the level itself.
    """
    base_level = SHAPE_COMPATIBILITY.get(face_shape, {}).get(frame_shape, "Medium")

    width_mismatch = (
        (face_width == "wide" and frame_width == "narrow")
        or (face_width == "narrow" and frame_width == "wide")
    )
    level = _downgrade(base_level) if width_mismatch else base_level

    return {
        "compatibility": level,
        "face_shape": face_shape,
        "face_width": face_width,
        "frame_shape": frame_shape,
        "frame_width": frame_width,
        "width_mismatch": width_mismatch,
    }
