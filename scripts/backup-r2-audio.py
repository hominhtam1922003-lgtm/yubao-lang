#!/usr/bin/env python3
"""
Sao lưu toàn bộ file MP3 cũ trên Cloudflare R2 (`yubao-audio`) trước khi đẩy lô âm thanh mới (`scripts/backup-r2-audio.py`):
- Quét toàn bộ object trong bucket R2 và tải song song về thư mục đích (ổ cứng hoặc thư mục Google Drive Desktop).
- Hỗ trợ chạy tiếp (resume): bỏ qua file đã tồn tại trùng đúng kích thước byte, sinh `backup-manifest.json`.
- Bảo mật (YL-134): đọc R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY hoàn toàn từ biến môi trường.

Ví dụ chạy trước khi cutover audio-v9:
    $env:R2_ACCOUNT_ID = "59e20ba1e96dd29a96006696171db7f2"
    $env:R2_ACCESS_KEY_ID = "<NEW_ACCESS_KEY_ID>"
    $env:R2_SECRET_ACCESS_KEY = "<NEW_SECRET_ACCESS_KEY>"
    python scripts/backup-r2-audio.py --out "G:\\My Drive\\yubao-r2-backup-v8" --workers 32
"""
from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import sys
import time
from pathlib import Path

import boto3
from botocore.config import Config

DEFAULT_BUCKET = "yubao-audio"


def main() -> int:
    parser = argparse.ArgumentParser(description="Backup Cloudflare R2 bucket objects before cutover.")
    parser.add_argument("--bucket", default=DEFAULT_BUCKET)
    parser.add_argument("--prefix", default="audio/")
    parser.add_argument("--out", required=True, help="Target local or Google Drive Desktop folder")
    parser.add_argument("--workers", type=int, default=32)
    args = parser.parse_args()

    acct = os.environ.get("R2_ACCOUNT_ID", "").strip()
    ak = os.environ.get("R2_ACCESS_KEY_ID", "").strip()
    sk = os.environ.get("R2_SECRET_ACCESS_KEY", "").strip()
    if not (acct and ak and sk):
        print("[ERROR] Missing R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY in env.", file=sys.stderr)
        return 2

    out_dir = Path(args.out).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    client = boto3.client(
        "s3",
        endpoint_url=f"https://{acct}.r2.cloudflarestorage.com",
        aws_access_key_id=ak,
        aws_secret_access_key=sk,
        region_name="auto",
        config=Config(
            signature_version="s3v4",
            s3={"addressing_style": "path"},
            request_checksum_calculation="when_required",
            response_checksum_validation="when_required",
            max_pool_connections=max(64, args.workers * 2),
            retries={"max_attempts": 3, "mode": "standard"},
        ),
    )

    print(f"[r2-backup] Listing '{args.bucket}' prefix='{args.prefix}'...", flush=True)
    objects: list[tuple[str, int, str]] = []
    paginator = client.get_paginator("list_objects_v2")
    for page in paginator.paginate(Bucket=args.bucket, Prefix=args.prefix):
        for obj in page.get("Contents", []):
            key = str(obj["Key"])
            size = int(obj["Size"])
            etag = str(obj.get("ETag", "")).strip('"')
            objects.append((key, size, etag))

    print(f"[r2-backup] Found {len(objects)} objects. Downloading to {out_dir}...", flush=True)
    if not objects:
        return 0

    def download_one(item: tuple[str, int, str]) -> tuple[str, int, bool, str | None]:
        key, size, _ = item
        dest = out_dir / key
        dest.parent.mkdir(parents=True, exist_ok=True)
        if dest.exists() and dest.stat().st_size == size:
            return key, size, True, None
        last_err = None
        for attempt in range(3):
            try:
                client.download_file(args.bucket, key, str(dest))
                return key, size, False, None
            except Exception as e:
                last_err = f"{type(e).__name__}: {e}"
                time.sleep(0.5 * (attempt + 1))
        return key, size, False, last_err

    t0 = time.monotonic()
    ok = 0
    skipped = 0
    total_b = 0
    failed: list[tuple[str, str]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        for i, (key, size, was_skip, err) in enumerate(ex.map(download_one, objects), 1):
            if err:
                failed.append((key, err))
            else:
                ok += 1
                if was_skip:
                    skipped += 1
                total_b += size
            if i % 500 == 0 or i == len(objects):
                el = max(0.1, time.monotonic() - t0)
                print(
                    f"[r2-backup] {i}/{len(objects)} ok={ok} skipped={skipped} fail={len(failed)} MB={total_b/(1024*1024):.1f} ({i/el:.1f}/s)",
                    flush=True,
                )

    manifest_path = out_dir / "backup-manifest.json"
    manifest_path.write_text(
        json.dumps(
            {
                "bucket": args.bucket,
                "prefix": args.prefix,
                "backedUpAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                "totalObjects": len(objects),
                "okCount": ok,
                "skippedCount": skipped,
                "failedCount": len(failed),
                "totalBytes": total_b,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    if failed:
        print(f"[ERROR] {len(failed)} downloads failed: {failed[:5]}", file=sys.stderr)
        return 1
    print(f"[r2-backup] PASS {ok}/{len(objects)} backed up ({total_b/(1024*1024):.2f} MB) -> {out_dir}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
