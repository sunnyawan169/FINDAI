"""Face recognition service — modular provider with InsightFace (preferred) and DeepFace fallback.

Embedding format: 512-dimensional float32 numpy array, serialized as raw bytes via .tobytes().
"""

from __future__ import annotations

import logging
from abc import ABC, abstractmethod
from pathlib import Path
from typing import List, Optional, Tuple

import numpy as np
from PIL import Image as PILImage

logger = logging.getLogger(__name__)

# ─── Provider Interface ──────────────────────────────────────

class FaceProvider(ABC):
    """Abstract face recognition provider."""

    @abstractmethod
    def detect_faces(self, image_path: str | Path) -> List[dict]:
        """Return list of detected faces with bounding boxes."""
        ...

    @abstractmethod
    def generate_embedding(self, image_path: str | Path) -> Optional[np.ndarray]:
        """Generate a 512-dim embedding from the best face in the image."""
        ...

    @abstractmethod
    def generate_embedding_from_crop(self, face_image: np.ndarray) -> Optional[np.ndarray]:
        """Generate embedding from a pre-cropped face numpy array."""
        ...


# ─── InsightFace Provider ────────────────────────────────────

class InsightFaceProvider(FaceProvider):
    """Uses InsightFace buffalo_l model for face detection + recognition."""

    def __init__(self):
        self._app = None
        self._init_model()

    def _init_model(self):
        try:
            import insightface
            from insightface.app import FaceAnalysis
            self._app = FaceAnalysis(name="buffalo_l", providers=["CPUExecutionProvider"])
            self._app.prepare(ctx_id=-1, det_size=(640, 640))
            logger.info("InsightFace buffalo_l loaded successfully")
        except Exception as e:
            logger.warning(f"InsightFace failed to load: {e}")
            self._app = None

    @property
    def available(self) -> bool:
        return self._app is not None

    def detect_faces(self, image_path: str | Path) -> List[dict]:
        if not self._app:
            return []
        import cv2
        img = cv2.imread(str(image_path))
        if img is None:
            return []
        faces = self._app.get(img)
        results = []
        for f in faces:
            results.append({
                "bbox": f.bbox.tolist(),
                "det_score": float(f.det_score),
            })
        return results

    def generate_embedding(self, image_path: str | Path) -> Optional[np.ndarray]:
        if not self._app:
            return None
        import cv2
        img = cv2.imread(str(image_path))
        if img is None:
            return None
        faces = self._app.get(img)
        if len(faces) == 0:
            return None
        # Pick the face with highest detection score
        best = max(faces, key=lambda f: f.det_score)
        embedding = best.normed_embedding
        if embedding is None:
            return None
        return embedding.astype(np.float32)

    def generate_embedding_from_crop(self, face_image: np.ndarray) -> Optional[np.ndarray]:
        if not self._app:
            return None
        faces = self._app.get(face_image)
        if len(faces) == 0:
            return None
        best = max(faces, key=lambda f: f.det_score)
        return best.normed_embedding.astype(np.float32) if best.normed_embedding is not None else None


# ─── OpenCV Provider (YuNet + SFace) ─────────────────────────

class OpenCVProvider(FaceProvider):
    """Face detection (YuNet) + recognition (SFace) built into OpenCV.

    Needs no compiler and no extra packages — only two small ONNX model files
    (downloaded automatically into backend/models on first use). SFace scores
    99.4% on LFW. Embeddings are 128-d, so they are never compared with
    InsightFace (512-d) or DeepFace/VGG-Face (4096-d) vectors.
    """

    MODELS = {
        "det": ("face_detection_yunet_2023mar.onnx",
                "https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx"),
        "rec": ("face_recognition_sface_2021dec.onnx",
                "https://github.com/opencv/opencv_zoo/raw/main/models/face_recognition_sface/face_recognition_sface_2021dec.onnx"),
    }
    MODEL_DIR = Path(__file__).resolve().parents[2] / "models"

    def __init__(self):
        self._det = None
        self._rec = None
        try:
            import cv2
            det_path = self._ensure_model("det")
            rec_path = self._ensure_model("rec")
            self._det = cv2.FaceDetectorYN.create(str(det_path), "", (320, 320), 0.8, 0.3, 5000)
            self._rec = cv2.FaceRecognizerSF.create(str(rec_path), "")
            logger.info("OpenCV YuNet + SFace face engine loaded")
        except Exception as e:
            logger.warning(f"OpenCV face engine failed to load: {e}")
            self._det = self._rec = None

    def _ensure_model(self, key: str) -> Path:
        import os

        name, url = self.MODELS[key]
        bundled = self.MODEL_DIR / name
        if bundled.exists() and bundled.stat().st_size >= 100_000:
            return bundled
        # Read-only hosts (e.g. Vercel) set FACE_MODEL_DIR=/tmp/... for downloads.
        target_dir = Path(os.environ.get("FACE_MODEL_DIR", str(self.MODEL_DIR)))
        path = target_dir / name
        if not path.exists() or path.stat().st_size < 100_000:
            import urllib.request
            target_dir.mkdir(parents=True, exist_ok=True)
            logger.info(f"Downloading face model {name} ...")
            tmp = path.with_suffix(".part")
            urllib.request.urlretrieve(url, tmp)
            tmp.replace(path)
        return path

    @property
    def available(self) -> bool:
        return self._det is not None and self._rec is not None

    def _detect(self, img: np.ndarray):
        h, w = img.shape[:2]
        self._det.setInputSize((w, h))
        _, faces = self._det.detect(img)
        return [] if faces is None else list(faces)

    @staticmethod
    def _read(image_path) -> Optional[np.ndarray]:
        import cv2
        data = np.fromfile(str(image_path), dtype=np.uint8)  # handles non-ASCII paths on Windows
        return cv2.imdecode(data, cv2.IMREAD_COLOR) if data.size else None

    def detect_faces(self, image_path: str | Path) -> List[dict]:
        if not self.available:
            return []
        img = self._read(image_path)
        if img is None:
            return []
        return [{"bbox": f[:4].tolist(), "det_score": float(f[-1])} for f in self._detect(img)]

    def _embed(self, img: np.ndarray) -> Optional[np.ndarray]:
        faces = self._detect(img)
        if not faces:
            return None
        best = max(faces, key=lambda f: f[-1])
        aligned = self._rec.alignCrop(img, best)
        feat = self._rec.feature(aligned).flatten().astype(np.float32)
        n = np.linalg.norm(feat)
        return feat / n if n else None

    def generate_embedding(self, image_path: str | Path) -> Optional[np.ndarray]:
        if not self.available:
            return None
        img = self._read(image_path)
        return None if img is None else self._embed(img)

    def generate_embedding_from_crop(self, face_image: np.ndarray) -> Optional[np.ndarray]:
        if not self.available or face_image is None:
            return None
        return self._embed(face_image)


# ─── DeepFace Fallback Provider ──────────────────────────────

class DeepFaceProvider(FaceProvider):
    """Fallback provider using DeepFace (only used if InsightFace fails)."""

    def __init__(self):
        self._available = False
        try:
            import deepface  # noqa: F401
            self._available = True
            logger.info("DeepFace loaded as fallback provider")
        except ImportError:
            logger.warning("DeepFace not available")

    @property
    def available(self) -> bool:
        return self._available

    def detect_faces(self, image_path: str | Path) -> List[dict]:
        if not self._available:
            return []
        try:
            from deepface import DeepFace
            # enforce_detection=True: raise if no face, instead of returning the whole image.
            result = DeepFace.extract_faces(str(image_path), enforce_detection=True)
            return [
                {"bbox": r.get("facial_area", {}), "det_score": float(r.get("confidence", 0) or 0)}
                for r in result
                if float(r.get("confidence", 1) or 0) >= 0.5
            ]
        except Exception:
            return []

    def generate_embedding(self, image_path: str | Path) -> Optional[np.ndarray]:
        if not self._available:
            return None
        try:
            from deepface import DeepFace
            result = DeepFace.represent(str(image_path), model_name="VGG-Face", enforce_detection=True)  # 4096-d: never confused with InsightFace (512) or SFace (128)
            if result and len(result) > 0:
                return np.array(result[0]["embedding"], dtype=np.float32)
        except Exception:
            pass
        return None

    def generate_embedding_from_crop(self, face_image: np.ndarray) -> Optional[np.ndarray]:
        # DeepFace works better with file paths; convert array to temp file
        import tempfile, cv2
        try:
            with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
                cv2.imwrite(tmp.name, face_image)
                return self.generate_embedding(tmp.name)
        except Exception:
            return None


# ─── Face Service (Singleton) ────────────────────────────────

class FaceService:
    """Unified face service — picks the best available provider."""

    def __init__(self):
        from app.config import settings

        preferred = {
            "insightface": InsightFaceProvider,
            "opencv": OpenCVProvider,
            "deepface": DeepFaceProvider,
        }.get(settings.face_provider, InsightFaceProvider)
        order = [preferred] + [p for p in (InsightFaceProvider, OpenCVProvider, DeepFaceProvider) if p is not preferred]
        self._provider = None
        for provider_cls in order:
            candidate = provider_cls()
            if getattr(candidate, "available", False):
                self._provider = candidate
                break
            logger.info(f"{provider_cls.__name__} unavailable, trying next engine")
        if self._provider is None:
            self._provider = candidate
            logger.error("No face recognition engine is available.")
        else:
            logger.info(f"Face engine in use: {type(self._provider).__name__}")

    @property
    def available(self) -> bool:
        return bool(getattr(self._provider, "available", False))

    @property
    def provider_name(self) -> str:
        return type(self._provider).__name__ if self.available else "none"

    def detect_faces(self, image_path: str | Path) -> List[dict]:
        return self._provider.detect_faces(image_path)

    def validate_face(self, image_path: str | Path) -> Tuple[bool, str]:
        """Validate that the image has exactly one usable face.
        Returns (is_valid, message)."""
        try:
            pil = PILImage.open(image_path)
            pil.verify()
        except Exception:
            return False, "Invalid or corrupt image file."

        if not self.available:
            return False, "Face recognition engine is not installed on the server. Contact the administrator."
        faces = self.detect_faces(image_path)
        if len(faces) == 0:
            return False, "No usable face detected. Please upload a clearer image."
        if len(faces) > 1:
            return False, "Multiple faces detected. Please upload an image containing one person."
        return True, "Face validated successfully."

    def generate_embedding(self, image_path: str | Path) -> Optional[np.ndarray]:
        return self._provider.generate_embedding(image_path)

    def generate_embedding_from_face(self, face_image: np.ndarray) -> Optional[np.ndarray]:
        return self._provider.generate_embedding_from_crop(face_image)

    @staticmethod
    def compare_embeddings(emb1: np.ndarray, emb2: np.ndarray) -> float:
        """Compute cosine similarity between two embedding vectors.
        Returns a float between -1 and 1 (higher = more similar)."""
        emb1 = emb1.flatten().astype(np.float64)
        emb2 = emb2.flatten().astype(np.float64)
        if emb1.shape != emb2.shape:
            return -1.0  # produced by different face engines: not comparable
        dot = np.dot(emb1, emb2)
        norm = np.linalg.norm(emb1) * np.linalg.norm(emb2)
        if norm == 0:
            return 0.0
        return float(dot / norm)

    @staticmethod
    def embedding_to_bytes(embedding: np.ndarray) -> bytes:
        """Serialize a numpy embedding to bytes for database storage."""
        return embedding.astype(np.float32).tobytes()

    @staticmethod
    def bytes_to_embedding(data: bytes) -> np.ndarray:
        """Deserialize bytes back to a numpy embedding."""
        return np.frombuffer(data, dtype=np.float32)


# Module-level lazy singleton
_face_service_instance: Optional[FaceService] = None


def get_face_service() -> FaceService:
    """Lazy-initialize FaceService on first use (avoids blocking startup)."""
    global _face_service_instance
    if _face_service_instance is None:
        logger.info("Initializing FaceService (first use)...")
        _face_service_instance = FaceService()
        logger.info("FaceService ready.")
    return _face_service_instance


# Keep backward-compatible reference
face_service: FaceService = None  # type: ignore  # use get_face_service() instead
