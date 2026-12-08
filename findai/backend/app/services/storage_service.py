"""Storage abstraction — LocalStorageProvider for MVP, AlibabaOSSStorageProvider adapter ready."""

from __future__ import annotations

import shutil
from abc import ABC, abstractmethod
from pathlib import Path

from app.config import settings


class StorageProvider(ABC):
    """Base interface for file storage."""

    @abstractmethod
    def upload_image(self, src_path: str | Path, dest_filename: str) -> str:
        """Upload an image file and return its accessible URL/path."""
        ...

    @abstractmethod
    def upload_snapshot(self, src_path: str | Path, dest_filename: str) -> str:
        """Upload a camera snapshot and return its accessible URL/path."""
        ...

    @abstractmethod
    def get_file_url(self, filename: str, folder: str = "uploads") -> str:
        """Return the URL or path for a stored file."""
        ...


class LocalStorageProvider(StorageProvider):
    """Stores files on the local filesystem (MVP)."""

    def upload_image(self, src_path: str | Path, dest_filename: str) -> str:
        dest = settings.upload_path / dest_filename
        shutil.copy2(str(src_path), str(dest))
        return f"/uploads/{dest_filename}"

    def upload_snapshot(self, src_path: str | Path, dest_filename: str) -> str:
        dest = settings.snapshot_path / dest_filename
        shutil.copy2(str(src_path), str(dest))
        return f"/snapshots/{dest_filename}"

    def get_file_url(self, filename: str, folder: str = "uploads") -> str:
        return f"/{folder}/{filename}"


class AlibabaOSSStorageProvider(StorageProvider):
    """Alibaba Cloud OSS adapter (placeholder — activate when credentials are available)."""

    def __init__(self):
        self.bucket = settings.oss_bucket
        self.endpoint = settings.oss_endpoint
        self._client = None
        # Only initialise if credentials exist
        if settings.oss_access_key_id and settings.oss_access_key_secret:
            try:
                import oss2
                auth = oss2.Auth(settings.oss_access_key_id, settings.oss_access_key_secret)
                self._client = oss2.Bucket(auth, self.endpoint, self.bucket)
            except ImportError:
                self._client = None

    def upload_image(self, src_path: str | Path, dest_filename: str) -> str:
        if self._client:
            key = f"uploads/{dest_filename}"
            self._client.put_object_from_file(key, str(src_path))
            return f"https://{self.bucket}.{self.endpoint}/{key}"
        # Fallback to local
        return LocalStorageProvider().upload_image(src_path, dest_filename)

    def upload_snapshot(self, src_path: str | Path, dest_filename: str) -> str:
        if self._client:
            key = f"snapshots/{dest_filename}"
            self._client.put_object_from_file(key, str(src_path))
            return f"https://{self.bucket}.{self.endpoint}/{key}"
        return LocalStorageProvider().upload_snapshot(src_path, dest_filename)

    def get_file_url(self, filename: str, folder: str = "uploads") -> str:
        if self._client:
            return f"https://{self.bucket}.{self.endpoint}/{folder}/{filename}"
        return LocalStorageProvider().get_file_url(filename, folder)


class SupabaseStorageProvider(StorageProvider):
    """Supabase Storage (S3-compatible, survives server restarts/redeploys).

    Files go to a public bucket under random UUID names (unguessable URLs).
    Needs SUPABASE_URL and SUPABASE_SERVICE_KEY (service_role key — server only,
    never expose it to the browser). The bucket is created automatically.
    """

    _bucket_ready = False

    def __init__(self):
        if not (settings.supabase_url and settings.supabase_service_key):
            raise RuntimeError("STORAGE_PROVIDER=supabase needs SUPABASE_URL and SUPABASE_SERVICE_KEY.")
        self.base = settings.supabase_url.rstrip("/")
        self.bucket = settings.supabase_bucket
        self.headers = {
            "Authorization": f"Bearer {settings.supabase_service_key}",
            "apikey": settings.supabase_service_key,
        }
        if not SupabaseStorageProvider._bucket_ready:
            self._ensure_bucket()

    def _ensure_bucket(self) -> None:
        import httpx
        r = httpx.get(f"{self.base}/storage/v1/bucket/{self.bucket}", headers=self.headers, timeout=20)
        if r.status_code != 200:
            r = httpx.post(f"{self.base}/storage/v1/bucket", headers=self.headers, timeout=20,
                           json={"id": self.bucket, "name": self.bucket, "public": True})
            if r.status_code not in (200, 201, 409):
                raise RuntimeError(f"Could not create Supabase bucket '{self.bucket}': {r.status_code} {r.text}")
        SupabaseStorageProvider._bucket_ready = True

    def _upload(self, src_path: str | Path, key: str) -> str:
        import httpx
        suffix = Path(key).suffix.lower()
        ctype = {".png": "image/png", ".webp": "image/webp"}.get(suffix, "image/jpeg")
        with open(src_path, "rb") as fh:
            r = httpx.post(f"{self.base}/storage/v1/object/{self.bucket}/{key}", timeout=60,
                           headers={**self.headers, "Content-Type": ctype, "x-upsert": "true"},
                           content=fh.read())
        if r.status_code not in (200, 201):
            raise RuntimeError(f"Supabase upload failed: {r.status_code} {r.text}")
        return self.get_file_url(Path(key).name, key.split("/", 1)[0])

    def upload_image(self, src_path: str | Path, dest_filename: str) -> str:
        return self._upload(src_path, f"uploads/{dest_filename}")

    def upload_snapshot(self, src_path: str | Path, dest_filename: str) -> str:
        return self._upload(src_path, f"snapshots/{dest_filename}")

    def get_file_url(self, filename: str, folder: str = "uploads") -> str:
        return f"{self.base}/storage/v1/object/public/{self.bucket}/{folder}/{filename}"


def get_storage() -> StorageProvider:
    """Factory: return the configured storage provider."""
    if settings.storage_provider == "supabase":
        return SupabaseStorageProvider()
    if settings.storage_provider == "oss":
        return AlibabaOSSStorageProvider()
    return LocalStorageProvider()
