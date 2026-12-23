"""Learned semantic token suggestions using the separate local MiniLM encoder.

The prototype bank describes reusable operations, not user instruction templates.
Cosine similarity is advisory (embeddings alone cannot reliably classify negation).
No cloud service, model-generated code, or additional dependencies.
"""
from math import sqrt, isfinite
from threading import Lock

MODEL = "all-minilm:latest"
PROTOTYPES = {
    "far": ["increase distance and separation", "keep apart and stay far away", "give something a wide berth"],
    "near": ["reduce distance and be close", "move adjacent and stay nearby", "approach and gather around"],
    "toward": ["move towards a location", "advance to a target area"],
    "away": ["leave a place and avoid its vicinity", "move away from a location"],
    "occupy": ["stand on specific squares", "place pieces in a region"],
    "control": ["attack squares and influence territory", "control and dominate an area"],
    "avoidcontrol": ["avoid controlling or attacking squares", "reduce influence over a region"],
    "samefile": ["align vertically on the same file", "place in one column"],
    "samerank": ["align horizontally on the same rank", "place in one row"],
    "samediagonal": ["align along a diagonal", "form a slanted diagonal line"],
    "spread": ["disperse pieces across the board", "spread apart from each other"],
    "cluster": ["group together close to one another", "collect into a compact group"],
    "advance": ["push forward towards enemy territory", "advance pieces"],
    "retreat": ["return towards home and fall back", "withdraw from enemy territory"],
    "attack": ["threaten and attack enemy pieces", "target their piece"],
    "protect": ["defend and protect friendly pieces", "provide cover and support"],
    "offset": ["relative positions left right above below", "specific spatial displacement between pieces"],
    "formation": ["geometric shape or pattern with chess pieces", "arrange pieces into a formation"],
    "weights": ["strategic chess playing style and preferences", "change evaluation priorities"],
    "pace": ["play faster or slower and adjust time per move", "change thinking speed"],
    "depth": ["play stronger or weaker and adjust search depth", "change difficulty"],
    "opening": ["choose a chess opening or gambit", "avoid an opening variation"],
    "condition": ["only under certain conditions or in a phase", "conditional behavior after a move number"],
}
_LABELS = [(label, phrase) for label, phrases in PROTOTYPES.items() for phrase in phrases]
_cache = {}
_lock = Lock()


def _unit(v):
    if not isinstance(v, list) or not v or not all(isinstance(x, (int, float)) and isfinite(x) for x in v):
        raise ValueError("Invalid embedding vector")
    norm = sqrt(sum(x*x for x in v))
    if not norm:
        raise ValueError("Empty embedding vector")
    return [x/norm for x in v]


def _embed(api, model, texts):
    result = api("/api/embed", {"model": model, "input": texts, "keep_alive": "2m"}, timeout=70)
    vectors = result.get("embeddings", [])
    if len(vectors) != len(texts):
        raise ValueError("Unexpected embedding count")
    return [_unit(v) for v in vectors]


def tokenize_spans(api, model, spans):
    """Map unknown semantic spans to the three closest reusable concept tokens."""
    if not isinstance(spans, list) or not 1 <= len(spans) <= 6:
        raise ValueError("Provide one to six text spans")
    if any(not isinstance(s, str) or not s.strip() or len(s) > 500 for s in spans):
        raise ValueError("Invalid text span")
    with _lock:
        if model not in _cache:
            _cache[model] = _embed(api, model, [p for _, p in _LABELS])
        bank = _cache[model]
    vectors = _embed(api, model, spans)
    output = []
    for phrase, vector in zip(spans, vectors):
        if any(len(v) != len(vector) for v in bank):
            raise ValueError("Mismatched embedding dimensions")
        scores = {}
        for (label, _), prototype in zip(_LABELS, bank):
            similarity = sum(a*b for a,b in zip(vector, prototype))
            scores[label] = max(scores.get(label, -1), similarity)
        best = sorted(scores.items(), key=lambda pair: (-pair[1], pair[0]))[:3]
        output.append({"span": phrase, "concepts": [{"token": label, "similarity": round(score, 4)} for label, score in best]})
    return output
