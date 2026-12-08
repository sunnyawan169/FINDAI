"""Matching engine — searches candidates and calculates composite match scores."""

from __future__ import annotations

from typing import List, Optional

import numpy as np
from sqlalchemy.orm import Session

from app.config import settings
from app.models.models import FoundPerson, Match, MissingPerson
from app.services.face_service import FaceService


def calculate_face_similarity(emb1: np.ndarray, emb2: np.ndarray) -> float:
    """Cosine similarity between two face embeddings (0–1 range for display)."""
    sim = FaceService.compare_embeddings(emb1, emb2)
    # Clamp to 0-1 for display (cosine can be negative for unrelated faces)
    return max(0.0, min(1.0, (sim + 1.0) / 2.0))


def calculate_age_compatibility(age1: Optional[int], age2: Optional[int]) -> float:
    """Score age compatibility (0-1) with tolerance for reported-vs-estimated ages.

    Exact = 1.0, ±2 years = 0.9, ±5 = 0.7, ±8 = 0.5, ±12 = 0.3, else 0.1.
    """
    if age1 is None or age2 is None:
        return 0.5  # Unknown → neutral
    diff = abs(age1 - age2)
    if diff == 0:
        return 1.0
    if diff <= 2:
        return 0.9
    if diff <= 5:
        return 0.7
    if diff <= 8:
        return 0.5
    if diff <= 12:
        return 0.3
    return 0.1


def calculate_gender_compatibility(g1: Optional[str], g2: Optional[str]) -> float:
    """Score gender compatibility (0-1)."""
    if not g1 or not g2:
        return 0.5  # Unknown → neutral
    return 1.0 if g1.lower() == g2.lower() else 0.0


def calculate_overall_score(face: float, age: float) -> float:
    """Weighted composite of face + age only (weights renormalised to sum to 1).

    Location is deliberately excluded: a found person is rarely recovered at the
    missing person's last-seen place, so proximity only penalised true matches.
    """
    total = settings.weight_face + settings.weight_age
    if total <= 0:
        return face
    return (face * settings.weight_face + age * settings.weight_age) / total


def search_candidates(
    db: Session,
    query_embedding: np.ndarray,
    age: Optional[int] = None,
    gender: Optional[str] = None,
    top_n: int = 5,
    threshold: Optional[float] = None,
) -> List[dict]:
    """Search all missing persons with embeddings, rank by composite score.

    Returns a list of dicts with match details, sorted by overall_match_score descending.
    """
    if threshold is None:
        threshold = settings.face_match_threshold

    # 1) Load only the columns needed for scoring (no full ORM objects).
    rows = db.query(
        MissingPerson.id, MissingPerson.face_embedding, MissingPerson.age, MissingPerson.gender,
    ).filter(
        MissingPerson.face_embedding.isnot(None),
        MissingPerson.status.in_(["MISSING", "POTENTIAL_MATCH"]),
    ).all()
    if not rows:
        return []

    query = np.asarray(query_embedding, dtype=np.float32).ravel()
    dim = query.shape[0]

    # 2) Only compare embeddings from the same model (same dimension). Mixing
    #    InsightFace (512-d) and DeepFace/Facenet (128-d) vectors is meaningless.
    ids, vecs, ages, genders = [], [], [], []
    for pid, blob, age_, gender_ in rows:
        v = FaceService.bytes_to_embedding(blob)
        if v.shape[0] != dim:
            continue
        ids.append(pid); vecs.append(v); ages.append(age_); genders.append(gender_)
    if not vecs:
        return []

    # 3) Vectorised cosine similarity for all candidates at once.
    mat = np.vstack(vecs).astype(np.float32)
    norms = np.linalg.norm(mat, axis=1) * (np.linalg.norm(query) or 1.0)
    norms[norms == 0] = 1.0
    cos = (mat @ query) / norms
    face_sims = np.clip((cos + 1.0) / 2.0, 0.0, 1.0)

    keep = np.nonzero(face_sims >= threshold)[0]
    scored = []
    for i in keep:
        face_sim = float(face_sims[i])
        age_score = calculate_age_compatibility(age, ages[i])
        gender_score = calculate_gender_compatibility(gender, genders[i])
        scored.append((calculate_overall_score(face_sim, age_score), i, face_sim, age_score, gender_score))
    scored.sort(key=lambda t: t[0], reverse=True)
    scored = scored[:top_n]

    # 4) Fetch full records only for the winners.
    by_id = {
        mp.id: mp for mp in db.query(MissingPerson).filter(MissingPerson.id.in_([ids[t[1]] for t in scored])).all()
    } if scored else {}
    candidates = []
    for overall, i, face_sim, age_score, gender_score in scored:
        candidates.append({
            "missing_person": by_id[ids[i]],
            "face_similarity": round(face_sim, 4),
            "age_score": round(age_score, 4),
            "gender_score": round(gender_score, 4),
            "overall_match_score": round(overall, 4),
        })
    return candidates

def create_match_from_candidate(
    db: Session,
    candidate: dict,
    found_person_id: Optional[str] = None,
    camera_id: Optional[str] = None,
) -> Match:
    """Persist a candidate as a Match record."""
    mp = candidate["missing_person"]
    match = Match(
        missing_person_id=mp.id,
        found_person_id=found_person_id,
        camera_id=camera_id,
        face_similarity=candidate["face_similarity"],
        age_score=candidate["age_score"],
        gender_score=candidate["gender_score"],
        overall_match_score=candidate["overall_match_score"],
        status="POTENTIAL",
    )
    db.add(match)
    # Update missing person status
    if mp.status == "MISSING":
        mp.status = "POTENTIAL_MATCH"
    db.commit()
    db.refresh(match)
    return match
