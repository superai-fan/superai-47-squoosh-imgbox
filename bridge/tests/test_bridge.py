"""Integration tests for SuperAI PixelShrink FastAPI + Pillow Bridge."""

from __future__ import annotations

import base64
import io
import math
import sys
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

# Ensure bridge module is importable regardless of working directory
BRIDGE_DIR = Path(__file__).resolve().parents[1]
if str(BRIDGE_DIR) not in sys.path:
    sys.path.insert(0, str(BRIDGE_DIR))

from server import app  # noqa: E402


client = TestClient(app)


def _build_detailed_jpeg_with_exif(width: int = 800, height: int = 600) -> bytes:
    """Create a rich photographic-style RGB image embedded with real EXIF metadata."""
    img = Image.new("RGB", (width, height))
    pixels = img.load()
    assert pixels is not None

    for y in range(height):
        for x in range(width):
            r = int((x / width) * 200 + 35 * math.sin(x * 0.04)) % 256
            g = int((y / height) * 180 + 40 * math.cos(y * 0.05)) % 256
            b = int(((x + y) / (width + height)) * 220 + ((x * 17 + y * 31) % 25)) % 256
            pixels[x, y] = (r, g, b)

    exif = Image.Exif()
    exif[0x010F] = "SuperCam Optical"  # Make
    exif[0x0110] = "SC-7R Mark V"  # Model
    exif[0x0131] = "Studio RAW 4.2"  # Software
    exif[0x0132] = "2026:05:18 14:32:09"  # DateTime
    exif[0x013B] = "Sample Photographer"  # Artist

    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=98, exif=exif.tobytes())
    return buf.getvalue()


def test_health_endpoint() -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert "webp" in data["supported_formats"]
    assert "jpeg" in data["supported_formats"]
    assert "png" in data["supported_formats"]


def test_presets_crud() -> None:
    list_resp = client.get("/api/presets")
    assert list_resp.status_code == 200
    initial_count = len(list_resp.json())
    assert initial_count >= 1

    create_resp = client.post(
        "/api/presets",
        json={
            "name": "测试极限压缩",
            "description": "WebP 60% 极限体积",
            "output_format": "webp",
            "quality": 60,
            "max_edge": 1000,
            "quantize": True,
            "quantize_colors": 64,
            "strip_exif": True,
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    preset_id = created["id"]
    assert created["name"] == "测试极限压缩"

    del_resp = client.delete(f"/api/presets/{preset_id}")
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted"] is True

    missing_resp = client.delete(f"/api/presets/{preset_id}")
    assert missing_resp.status_code == 404


def test_image_compress_reduces_size_and_strips_exif() -> None:
    source_jpeg = _build_detailed_jpeg_with_exif(800, 600)

    # Confirm source genuinely carries EXIF metadata before compression
    src_check = Image.open(io.BytesIO(source_jpeg))
    assert len(src_check.getexif()) >= 4

    resp = client.post(
        "/api/image/compress",
        files={"file": ("sample-with-exif.jpg", source_jpeg, "image/jpeg")},
        data={
            "output_format": "webp",
            "quality": "72",
            "max_edge": "640",
            "quantize": "false",
            "strip_exif": "true",
        },
    )
    assert resp.status_code == 200
    body = resp.json()

    assert body["original_bytes"] == len(source_jpeg)
    assert body["compressed_bytes"] < body["original_bytes"]
    assert body["saved_percent"] > 0
    assert body["output_width"] == 640
    assert body["output_height"] == 480
    assert body["exif_removed"] is True
    assert body["remaining_exif_count"] == 0
    assert len(body["stripped_exif_tags"]) >= 4

    # Independently decode output bytes with Pillow and verify ZERO EXIF remains
    out_bytes = base64.b64decode(body["output_base64"])
    out_img = Image.open(io.BytesIO(out_bytes))
    assert out_img.format == "WEBP"
    assert len(out_img.getexif()) == 0
    assert "exif" not in out_img.info


def test_image_compress_jpeg_and_png_quantization() -> None:
    source_jpeg = _build_detailed_jpeg_with_exif(400, 300)

    jpeg_resp = client.post(
        "/api/image/compress",
        files={"file": ("sample.jpg", source_jpeg, "image/jpeg")},
        data={
            "output_format": "jpeg",
            "quality": "65",
            "strip_exif": "true",
        },
    )
    assert jpeg_resp.status_code == 200
    jpeg_data = jpeg_resp.json()
    assert jpeg_data["compressed_bytes"] < jpeg_data["original_bytes"]
    assert jpeg_data["remaining_exif_count"] == 0

    out_jpeg = Image.open(io.BytesIO(base64.b64decode(jpeg_data["output_base64"])))
    assert len(out_jpeg.getexif()) == 0

    png_resp = client.post(
        "/api/image/compress",
        files={"file": ("sample.jpg", source_jpeg, "image/jpeg")},
        data={
            "output_format": "png",
            "quality": "90",
            "quantize": "true",
            "quantize_colors": "64",
            "strip_exif": "true",
        },
    )
    assert png_resp.status_code == 200
    png_data = png_resp.json()
    assert png_data["mime_type"] == "image/png"
    assert png_data["remaining_exif_count"] == 0


def test_jobs_and_batch_endpoints() -> None:
    job_resp = client.post(
        "/api/jobs",
        json={
            "batch_name": "商品图首屏优化",
            "file_count": 5,
            "output_format": "webp",
            "quality": 78,
            "strip_exif": True,
        },
    )
    assert job_resp.status_code == 201
    job = job_resp.json()
    job_id = job["id"]

    get_resp = client.get(f"/api/jobs/{job_id}")
    assert get_resp.status_code == 200
    assert get_resp.json()["id"] == job_id

    cancel_resp = client.post(f"/api/jobs/{job_id}/cancel")
    assert cancel_resp.status_code == 200
    assert cancel_resp.json()["status"] == "cancelled"

    batch_resp = client.post(
        "/api/batch",
        json={
            "batch_name": "图库批量瘦身",
            "items": [
                {"file_name": "a.jpg", "output_format": "webp", "quality": 80, "strip_exif": True},
                {"file_name": "b.png", "output_format": "jpeg", "quality": 85, "strip_exif": True},
            ],
        },
    )
    assert batch_resp.status_code == 201
    batch = batch_resp.json()
    assert batch["total_items"] == 2
    assert len(batch["job_ids"]) == 2
