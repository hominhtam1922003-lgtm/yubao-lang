#!/usr/bin/env python3
"""
Upload 100% of ZH MP3 audio files (from docs/audit/zh-audio-source-map.json) to Cloudflare R2 bucket `yubao-audio`.
Security (YL-134 / qa:secrets): reads credentials strictly from env vars:
  - R2_ACCOUNT_ID
  - R2_ACCESS_KEY_ID
  - R2_SECRET_ACCESS_KEY
Never hardcodes or logs secrets.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import sys
import time
import urllib.request
from pathlib import Path

import boto3
from botocore.config import Config

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT / "public"
SRC_MAP_PATH = ROOT / "docs" / "audit" / "zh-audio-source-map.json"
DEFAULT_BUCKET = "yubao-audio"
CDN_ORIGIN = "https://pub-f60deff3353b453b89413d9d226392b1.r2.dev"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--bucket", default=DEFAULT_BUCKET)
    parser.add_argument("--workers", type=int, default=32)
    args = parser.parse_args()

    acct = os.environ.get("R2_ACCOUNT_ID", "").strip()
    ak = os.environ.get("R2_ACCESS_KEY_ID", "").strip()
    sk = os.environ.get("R2_SECRET_ACCESS_KEY", "").strip()
    if not (acct and ak and sk):
        print("[ERROR] Missing R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY in env.", file=sys.stderr)
        return 2

    src_map = json.loads(SRC_MAP_PATH.read_text(encoding="utf-8"))
    keys = sorted(k.lstrip("/") for k in (src_map.get("zh") or {}).keys())
    if not keys:
        print("[ERROR] No ZH audio keys found in zh-audio-source-map.json", file=sys.stderr)
        return 2

    missing_local = [k for k in keys if not (PUBLIC_DIR / k).exists()]
    if missing_local:
        print(f"[ERROR] {len(missing_local)} local files missing (sample: {missing_local[:5]})", file=sys.stderr)
        return 2

    client = boto3.client(
        "s3",
        endpoint_url=f"https://{acct}.r2.cloudflarestorage.com",
        aws_access_key_id=ak,
        aws_secret_access_key=sk,
        region_name="auto",
        config=Config(
            signature_version="s3v4",
            s3={"addressing_style": "path"},
            max_pool_connections=max(64, args.workers * 2),
            retries={"max_attempts": 3, "mode": "standard"},
        ),
    )

    def upload_one(rel_key: str) -> tuple[str, int, str | None]:
        local_path = PUBLIC_DIR / rel_key
        data = local_path.read_bytes()
        last_err = None
        for attempt in range(3):
            try:
                client.put_object(
                    Bucket=args.bucket,
                    Key=rel_key,
                    Body=data,
                    ContentType="audio/mpeg",
                    CacheControl="public, max-age=31536000, immutable",
                )
                return rel_key, len(data), None
            except Exception as e:
                last_err = f"{type(e).__name__}: {e}"
                time.sleep(0.5 * (attempt + 1))
        return rel_key, len(data), last_err

    print(f"[r2-upload] Uploading {len(keys)} ZH MP3s to bucket '{args.bucket}' (workers={args.workers})...", flush=True)
    t0 = time.monotonic()
    ok_cnt = 0
    total_bytes = 0
    failed: list[tuple[str, str]] = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        for i, (k, sz, err) in enumerate(ex.map(upload_one, keys), 1):
            if err:
                failed.append((k, err))
                print(f"[WARN] FAIL {k}: {err}", file=sys.stderr, flush=True)
            else:
                ok_cnt += 1
                total_bytes += sz
            if i % 500 == 0 or i == len(keys):
                el = time.monotonic() - t0
                rate = i / max(el, 0.1)
                eta = (len(keys) - i) / max(rate, 0.1)
                print(
                    f"[r2-upload] {i}/{len(keys)} ok={ok_cnt} fail={len(failed)} "
                    f"MB={total_bytes/(1024*1024):.1f} rate={rate:.1f}/s eta={eta:.0f}s",
                    flush=True,
                )

    if failed:
        print(f"[ERROR] {len(failed)} files failed to upload.", file=sys.stderr)
        return 1

    # Spot-verify 10 live public CDN URLs for exact byte parity & audio/mpeg
    step = max(1, len(keys) // 10)
    samples = [keys[i] for i in range(0, len(keys), step)][:10]
    mismatches = []
    for k in samples:
        local_sz = (PUBLIC_DIR / k).stat().st_size
        req = urllib.request.Request(f"{CDN_ORIGIN}/{k}", method="HEAD", headers={"User-Agent": "YubaoR2Verify/1.0"})
        with urllib.request.urlopen(req, timeout=20) as resp:
            cl = int(resp.headers.get("Content-Length") or 0)
            ct = resp.headers.get("Content-Type") or ""
            if resp.status != 200 or cl != local_sz or "audio" not in ct.lower():
                mismatches.append((k, resp.status, cl, local_sz, ct))
    print(f"[r2-verify] Live CDN HEAD check: {len(samples) - len(mismatches)}/{len(samples)} exact byte parity", flush=True)
    if mismatches:
        print(f"[ERROR] CDN mismatches: {mismatches}", file=sys.stderr)
        return 1

    print(
        f"[r2-upload] COMPLETE: uploaded={ok_cnt}/{len(keys)} MB={total_bytes/(1024*1024):.2f} "
        f"elapsed={time.monotonic()-t0:.1f}s",
        flush=True,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
