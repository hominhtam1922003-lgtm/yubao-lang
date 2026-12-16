#!/usr/bin/env python3
"""
Sao lưu toàn bộ file MP3 cũ trên Cloudflare R2 (`yubao-audio`) trước khi đẩy lô âm thanh mới (`scripts/backup-r2-audio.py`):
- Quét toàn bộ object trong bucket R2 và tải song song về thư mục đích hoặc đóng gói thẳng thành 1 file `.tar` (`--tar-out`).
- Hỗ trợ tạm thời STS credentials (`R2_SESSION_TOKEN`) và chạy tiếp (resume).
- Bảo mật (YL-134): đọc R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_SESSION_TOKEN hoàn toàn từ biến môi trường.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import io
import json
import os
import sys
import tarfile
import threading
import time
from pathlib import Path

import boto3
from botocore.config import Config

DEFAULT_BUCKET = "yubao-audio"


def main() -> int:
    parser = argparse.ArgumentParser(description="Backup Cloudflare R2 bucket objects before cutover.")
    parser.add_argument("--bucket", default=DEFAULT_BUCKET)
    parser.add_argument("--prefix", default="audio/")
    parser.add_argument("--out", default="", help="Target local or Google Drive Desktop folder")
    parser.add_argument("--tar-out", default="", help="Pack directly into a single uncompressed .tar archive")
    parser.add_argument("--workers", type=int, default=48)
    args = parser.parse_args()

    if not args.out and not args.tar_out:
        print("[ERROR] Provide either --out <dir> or --tar-out <file.tar>.", file=sys.stderr)
        return 2

    acct = os.environ.get("R2_ACCOUNT_ID", "").strip()
    ak = os.environ.get("R2_ACCESS_KEY_ID", "").strip()
    sk = os.environ.get("R2_SECRET_ACCESS_KEY", "").strip()
    st = os.environ.get("R2_SESSION_TOKEN", "").strip() or None
    if not (acct and ak and sk):
        print("[ERROR] Missing R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY in env.", file=sys.stderr)
        return 2

    client = boto3.client(
        "s3",
        endpoint_url=f"https://{acct}.r2.cloudflarestorage.com",
        aws_access_key_id=ak,
        aws_secret_access_key=sk,
        aws_session_token=st,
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

    print(f"[r2-backup] Found {len(objects)} objects.", flush=True)
    if not objects:
        return 0

    t0 = time.monotonic()
    ok = 0
    skipped = 0
    total_b = 0
    failed: list[tuple[str, str]] = []

    if args.tar_out:
        tar_path = Path(args.tar_out).resolve()
        tar_path.parent.mkdir(parents=True, exist_ok=True)
        tar_lock = threading.Lock()
        manifest_entries: list[dict[str, object]] = []

        def fetch_one(item: tuple[str, int, str]) -> tuple[str, int, str, bytes | None, str | None]:
            key, size, etag = item
            last_err = None
            for attempt in range(3):
                try:
                    resp = client.get_object(Bucket=args.bucket, Key=key)
                    data = resp["Body"].read()
                    return key, len(data), etag, data, None
                except Exception as e:
                    last_err = f"{type(e).__name__}: {e}"
                    time.sleep(0.4 * (attempt + 1))
            return key, size, etag, None, last_err

        with tarfile.open(tar_path, "w") as tf:
            with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
                for i, (key, size, etag, data, err) in enumerate(ex.map(fetch_one, objects), 1):
                    if err or data is None:
                        failed.append((key, err or "empty"))
                    else:
                        info = tarfile.TarInfo(name=key)
                        info.size = len(data)
                        info.mtime = int(time.time())
                        with tar_lock:
                            tf.addfile(info, io.BytesIO(data))
                        ok += 1
                        total_b += len(data)
                        manifest_entries.append({"key": key, "size": len(data), "etag": etag})
                    if i % 1000 == 0 or i == len(objects):
                        el = max(0.1, time.monotonic() - t0)
                        print(
                            f"[r2-backup] {i}/{len(objects)} ok={ok} fail={len(failed)} MB={total_b/(1024*1024):.1f} ({i/el:.1f}/s)",
                            flush=True,
                        )
            manifest_bytes = json.dumps(
                {
                    "bucket": args.bucket,
                    "prefix": args.prefix,
                    "backedUpAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                    "totalObjects": len(objects),
                    "okCount": ok,
                    "failedCount": len(failed),
                    "totalBytes": total_b,
                    "entries": manifest_entries,
                },
                ensure_ascii=False,
            ).encode("utf-8")
            m_info = tarfile.TarInfo(name="backup-manifest.json")
            m_info.size = len(manifest_bytes)
            m_info.mtime = int(time.time())
            tf.addfile(m_info, io.BytesIO(manifest_bytes))

        if failed:
            print(f"[ERROR] {len(failed)} downloads failed: {failed[:5]}", file=sys.stderr)
            return 1
        print(
            f"[r2-backup] PASS {ok}/{len(objects)} packed ({tar_path.stat().st_size/(1024*1024):.2f} MB) -> {tar_path}",
            flush=True,
        )
        return 0

    out_dir = Path(args.out).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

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
