"""SuperAI 极速图压箱 - Local FastAPI + Pillow Image Compression Bridge."""

from __future__ import annotations

import base64
import io
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import ExifTags, Image
from pydantic import BaseModel, Field


app = FastAPI(
    title="SuperAI PixelShrink Bridge",
    version="1.0.0",
    description="Local offline image compression, format conversion, and EXIF/GPS scrubbing bridge.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


SUPPORTED_FORMATS = {
    "webp": ("WEBP", "image/webp"),
    "jpeg": ("JPEG", "image/jpeg"),
    "png": ("PNG", "image/png"),
}


class PresetCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    description: str = Field(default="", max_length=200)
    output_format: str = Field(default="webp")
    quality: int = Field(default=80, ge=1, le=100)
    max_edge: Optional[int] = Field(default=None, ge=64, le=12000)
    quantize: bool = Field(default=False)
    quantize_colors: int = Field(default=128, ge=16, le=256)
    strip_exif: bool = Field(default=True)


class PresetRecord(PresetCreate):
    id: str
    builtin: bool = False


class JobCreateRequest(BaseModel):
    batch_name: str = Field(..., min_length=1, max_length=120)
    file_count: int = Field(default=1, ge=1, le=1000)
    output_format: str = Field(default="webp")
    quality: int = Field(default=80, ge=1, le=100)
    strip_exif: bool = Field(default=True)
    max_edge: Optional[int] = Field(default=None, ge=64, le=12000)


class BatchItemSpec(BaseModel):
    file_name: str = Field(..., min_length=1, max_length=200)
    output_format: str = Field(default="webp")
    quality: int = Field(default=80, ge=1, le=100)
    strip_exif: bool = Field(default=True)


class BatchCreateRequest(BaseModel):
    batch_name: str = Field(default="批量压缩任务", min_length=1, max_length=120)
    items: List[BatchItemSpec] = Field(..., min_length=1)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _default_presets() -> Dict[str, PresetRecord]:
    initial = [
        PresetRecord(
            id="ecommerce-balanced",
            name="电商主图均衡",
            description="WebP 82% · 长边 1200px · 清除拍摄隐私",
            output_format="webp",
            quality=82,
            max_edge=1200,
            quantize=False,
            quantize_colors=128,
            strip_exif=True,
            builtin=True,
        ),
        PresetRecord(
            id="web-fast-webp",
            name="网页极速轻量",
            description="WebP 72% · 长边 1600px · 清除拍摄隐私",
            output_format="webp",
            quality=72,
            max_edge=1600,
            quantize=False,
            quantize_colors=128,
            strip_exif=True,
            builtin=True,
        ),
        PresetRecord(
            id="social-privacy-jpeg",
            name="社媒发图去定位",
            description="JPEG 85% · 长边 2048px · 抹除定位与机身信息",
            output_format="jpeg",
            quality=85,
            max_edge=2048,
            quantize=False,
            quantize_colors=128,
            strip_exif=True,
            builtin=True,
        ),
    ]
    return {item.id: item for item in initial}


PRESETS_STORE: Dict[str, PresetRecord] = _default_presets()
JOBS_STORE: Dict[str, Dict[str, Any]] = {}


def _extract_exif_tags(img: Image.Image) -> List[Dict[str, str]]:
    """Inspect standard EXIF, ExifIFD, and GPSInfo tags using Pillow."""
    tags: List[Dict[str, str]] = []
    exif = img.getexif()
    if not exif:
        return tags

    for tag_id, value in exif.items():
        tag_name = str(ExifTags.TAGS.get(tag_id, f"Tag_{tag_id}"))
        if tag_name in ("ExifOffset", "GPSInfo"):
            continue
        tags.append({"key": tag_name, "value": str(value)[:160]})

    # Exif Sub-IFD (0x8769)
    try:
        exif_sub = exif.get_ifd(0x8769)
        for tag_id, value in exif_sub.items():
            tag_name = str(ExifTags.TAGS.get(tag_id, f"Exif_{tag_id}"))
            tags.append({"key": tag_name, "value": str(value)[:160]})
    except (KeyError, ValueError, TypeError):
        exif_sub = {}

    # GPS Sub-IFD (0x8825)
    try:
        gps_sub = exif.get_ifd(0x8825)
        for tag_id, value in gps_sub.items():
            gps_name = str(ExifTags.GPSTAGS.get(tag_id, f"GPS_{tag_id}"))
            tags.append({"key": gps_name, "value": str(value)[:160]})
    except (KeyError, ValueError, TypeError):
        gps_sub = {}

    return tags


@app.get("/api/health")
def get_health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "service": "superai-pixelshrink-bridge",
        "pillow_version": Image.__version__,
        "supported_formats": list(SUPPORTED_FORMATS.keys()),
        "presets_count": len(PRESETS_STORE),
        "jobs_count": len(JOBS_STORE),
    }


@app.get("/api/presets")
def list_presets() -> List[Dict[str, Any]]:
    return [preset.model_dump() for preset in PRESETS_STORE.values()]


@app.post("/api/presets", status_code=201)
def create_preset(payload: PresetCreate) -> Dict[str, Any]:
    fmt = payload.output_format.lower().strip()
    if fmt not in SUPPORTED_FORMATS:
        raise HTTPException(status_code=400, detail="Unsupported output_format")

    preset_id = f"preset-{uuid.uuid4().hex[:10]}"
    record = PresetRecord(
        id=preset_id,
        name=payload.name.strip(),
        description=payload.description.strip(),
        output_format=fmt,
        quality=payload.quality,
        max_edge=payload.max_edge,
        quantize=payload.quantize,
        quantize_colors=payload.quantize_colors,
        strip_exif=payload.strip_exif,
        builtin=False,
    )
    PRESETS_STORE[preset_id] = record
    return record.model_dump()


@app.delete("/api/presets/{preset_id}")
def delete_preset(preset_id: str) -> Dict[str, Any]:
    if preset_id not in PRESETS_STORE:
        raise HTTPException(status_code=404, detail="Preset not found")
    removed = PRESETS_STORE.pop(preset_id)
    return {"deleted": True, "id": removed.id}


@app.post("/api/image/compress")
async def compress_image(
    file: UploadFile = File(...),
    output_format: str = Form("webp"),
    quality: int = Form(80),
    max_edge: Optional[int] = Form(None),
    quantize: bool = Form(False),
    quantize_colors: int = Form(128),
    strip_exif: bool = Form(True),
) -> Dict[str, Any]:
    fmt_key = output_format.lower().strip()
    if fmt_key not in SUPPORTED_FORMATS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported output_format '{output_format}'. Must be webp, jpeg, or png.",
        )

    if quality < 1 or quality > 100:
        raise HTTPException(status_code=400, detail="quality must be between 1 and 100")

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    try:
        src_img = Image.open(io.BytesIO(raw_bytes))
        src_img.load()
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid image file: {exc}") from exc

    original_bytes = len(raw_bytes)
    orig_w, orig_h = src_img.size
    detected_exif_tags = _extract_exif_tags(src_img)
    original_raw_exif = src_img.info.get("exif")

    # Rebuild pixel buffer cleanly so no lingering metadata dict survives
    has_alpha = src_img.mode in ("RGBA", "LA") or (
        src_img.mode == "P" and "transparency" in src_img.info
    )
    work_img = src_img.convert("RGBA" if has_alpha else "RGB")

    # Optional aspect-ratio resize by longest edge
    if max_edge is not None and max_edge > 0:
        longest = max(work_img.width, work_img.height)
        if longest > max_edge:
            ratio = max_edge / float(longest)
            new_w = max(1, int(round(work_img.width * ratio)))
            new_h = max(1, int(round(work_img.height * ratio)))
            work_img = work_img.resize((new_w, new_h), Image.Resampling.LANCZOS)

    pil_format, mime_type = SUPPORTED_FORMATS[fmt_key]

    # Flatten transparency onto pure white for JPEG
    if pil_format == "JPEG" and work_img.mode == "RGBA":
        white_bg = Image.new("RGB", work_img.size, (255, 255, 255))
        white_bg.paste(work_img, mask=work_img.split()[3])
        work_img = white_bg
    elif pil_format == "JPEG" and work_img.mode != "RGB":
        work_img = work_img.convert("RGB")

    # Optional real Pillow color quantization
    if quantize:
        clamped_colors = max(16, min(256, quantize_colors))
        if work_img.mode == "RGBA":
            quantized = work_img.quantize(
                colors=clamped_colors, method=Image.Quantize.FASTOCTREE
            )
            work_img = quantized if pil_format == "PNG" else quantized.convert("RGBA")
        else:
            quantized = work_img.quantize(
                colors=clamped_colors, method=Image.Quantize.MEDIANCUT
            )
            work_img = quantized if pil_format == "PNG" else quantized.convert("RGB")

    # Encode output
    out_buffer = io.BytesIO()
    save_kwargs: Dict[str, Any] = {}
    if pil_format == "WEBP":
        save_kwargs = {"quality": quality, "method": 5}
    elif pil_format == "JPEG":
        save_kwargs = {"quality": quality, "optimize": True, "progressive": True}
        if not strip_exif and original_raw_exif:
            save_kwargs["exif"] = original_raw_exif
    elif pil_format == "PNG":
        save_kwargs = {"optimize": True, "compress_level": 9}

    work_img.save(out_buffer, format=pil_format, **save_kwargs)
    out_bytes = out_buffer.getvalue()

    # Verify output EXIF state using Pillow directly
    verify_img = Image.open(io.BytesIO(out_bytes))
    remaining_exif_count = len(verify_img.getexif())
    out_w, out_h = verify_img.size

    compressed_bytes = len(out_bytes)
    saved_bytes = original_bytes - compressed_bytes
    saved_percent = round((saved_bytes / original_bytes) * 100.0, 2) if original_bytes > 0 else 0.0

    return {
        "original_bytes": original_bytes,
        "compressed_bytes": compressed_bytes,
        "saved_bytes": saved_bytes,
        "saved_percent": saved_percent,
        "original_width": orig_w,
        "original_height": orig_h,
        "output_width": out_w,
        "output_height": out_h,
        "output_format": fmt_key,
        "mime_type": mime_type,
        "exif_removed": bool(strip_exif and remaining_exif_count == 0),
        "stripped_exif_tags": detected_exif_tags if strip_exif else [],
        "remaining_exif_count": remaining_exif_count,
        "output_base64": base64.b64encode(out_bytes).decode("ascii"),
    }


@app.post("/api/jobs", status_code=201)
def create_job(payload: JobCreateRequest) -> Dict[str, Any]:
    fmt = payload.output_format.lower().strip()
    if fmt not in SUPPORTED_FORMATS:
        raise HTTPException(status_code=400, detail="Unsupported output_format")

    job_id = f"job-{uuid.uuid4().hex[:10]}"
    record = {
        "id": job_id,
        "batch_name": payload.batch_name,
        "file_count": payload.file_count,
        "output_format": fmt,
        "quality": payload.quality,
        "strip_exif": payload.strip_exif,
        "max_edge": payload.max_edge,
        "status": "completed",
        "progress": 100,
        "created_at": _now_iso(),
    }
    JOBS_STORE[job_id] = record
    return record


@app.get("/api/jobs")
def list_jobs() -> List[Dict[str, Any]]:
    return list(JOBS_STORE.values())


@app.get("/api/jobs/{job_id}")
def get_job(job_id: str) -> Dict[str, Any]:
    if job_id not in JOBS_STORE:
        raise HTTPException(status_code=404, detail="Job not found")
    return JOBS_STORE[job_id]


@app.post("/api/jobs/{job_id}/cancel")
def cancel_job(job_id: str) -> Dict[str, Any]:
    if job_id not in JOBS_STORE:
        raise HTTPException(status_code=404, detail="Job not found")
    JOBS_STORE[job_id]["status"] = "cancelled"
    return JOBS_STORE[job_id]


@app.post("/api/batch", status_code=201)
def create_batch(payload: BatchCreateRequest) -> Dict[str, Any]:
    batch_id = f"batch-{uuid.uuid4().hex[:10]}"
    job_ids: List[str] = []

    for item in payload.items:
        fmt = item.output_format.lower().strip()
        if fmt not in SUPPORTED_FORMATS:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported output_format '{item.output_format}' in batch item '{item.file_name}'",
            )
        jid = f"job-{uuid.uuid4().hex[:10]}"
        JOBS_STORE[jid] = {
            "id": jid,
            "batch_id": batch_id,
            "batch_name": payload.batch_name,
            "file_name": item.file_name,
            "file_count": 1,
            "output_format": fmt,
            "quality": item.quality,
            "strip_exif": item.strip_exif,
            "status": "completed",
            "progress": 100,
            "created_at": _now_iso(),
        }
        job_ids.append(jid)

    return {
        "batch_id": batch_id,
        "batch_name": payload.batch_name,
        "total_items": len(job_ids),
        "job_ids": job_ids,
        "status": "completed",
        "created_at": _now_iso(),
    }
