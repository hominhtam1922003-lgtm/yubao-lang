#!/usr/bin/env python3
"""
Universal Cloudflare R2 Audio Uploader (`scripts/upload-audio-r2.py`):
- Uploads MP3 files to R2 bucket `yubao-audio` using 32 concurrent threads.
- Modes:
    --ledger <path>   : upload every targetPaths/targetSlowPaths/rel listed as status=ok in a state.jsonl
    --prefix <prefix> : upload all MP3s under public/<prefix> (e.g. audio/en, audio/zh)
- Spot-checks live public R2 CDN HEAD Content-Length parity after upload.
- Security (YL-134): reads R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY strictly from env.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import hashlib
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
DEFAULT_BUCKET = "yubao-audio"
CDN_ORIGIN = "https://pub-f60deff3353b453b89413d9d226392b1.r2.dev"


def collect_keys(args) -> list[str]:
    keys: set[str] = set()
    if args.ledger:
        lp = Path(args.ledger)
        if not lp.is_absolute():
            lp = ROOT / lp
        for line in lp.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            r = json.loads(line)
            if r.get("status") != "ok":
                continue
            for p in r.get("targetPaths") or []:
                keys.add(str(p).lstrip("/"))
            for p in r.get("targetSlowPaths") or []:
                keys.add(str(p).lstrip("/"))
            if r.get("rel"):
                keys.add(str(r["rel"]).lstrip("/"))
    if args.prefix:
        base = PUBLIC_DIR / args.prefix.lstrip("/")
        for p in base.rglob("*.mp3"):
            keys.add(p.relative_to(PUBLIC_DIR).as_posix())
    return sorted(k for k in keys if (PUBLIC_DIR / k).exists())


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--ledger", default="")
    parser.add_argument("--prefix", default="")
    parser.add_argument("--bucket", default=DEFAULT_BUCKET)
    parser.add_argument("--workers", type=int, default=32)
    parser.add_argument("--skip-matching-md5", action="store_true", help="Skip objects whose R2 ETag matches local MD5")
    args = parser.parse_args()

    acct = os.environ.get("R2_ACCOUNT_ID", "").strip()
    ak = os.environ.get("R2_ACCESS_KEY_ID", "").strip()
    sk = os.environ.get("R2_SECRET_ACCESS_KEY", "").strip()
    st = os.environ.get("R2_SESSION_TOKEN", "").strip() or None
    if not (acct and ak and sk):
        print("[ERROR] Missing R2 credentials in env.", file=sys.stderr)
        return 2

    keys = collect_keys(args)
    if not keys:
        print("[ERROR] No files found to upload.", file=sys.stderr)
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

    if args.skip_matching_md5:
        remote_etags: dict[str, str] = {}
        paginator = client.get_paginator("list_objects_v2")
        for page in paginator.paginate(Bucket=args.bucket, Prefix=args.prefix.lstrip("/") if args.prefix else "audio/"):
            for obj in page.get("Contents", []):
                remote_etags[str(obj["Key"])] = str(obj.get("ETag", "")).strip('"')
        to_upload: list[str] = []
        skipped = 0
        for k in keys:
            rem = remote_etags.get(k)
            if rem and len(rem) == 32:
                local_md5 = hashlib.md5((PUBLIC_DIR / k).read_bytes()).hexdigest()
                if local_md5 == rem:
                    skipped += 1
                    continue
            to_upload.append(k)
        print(f"[r2-upload] Diff against R2: {len(to_upload)} changed/new to upload, {skipped} identical skipped.", flush=True)
        keys = to_upload
        if not keys:
            print("[r2-upload] PASS 0 files needed upload (100% already in sync with R2).", flush=True)
            return 0

    def upload_one(rel_key: str) -> tuple[str, int, str | None]:
        data = (PUBLIC_DIR / rel_key).read_bytes()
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

    print(f"[r2-upload] Uploading {len(keys)} MP3s to '{args.bucket}' (workers={args.workers})...", flush=True)
    t0 = time.monotonic()
    ok = 0
    total_b = 0
    failed = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        for i, (k, sz, err) in enumerate(ex.map(upload_one, keys), 1):
            if err:
                failed.append((k, err))
            else:
                ok += 1
                total_b += sz
            if i % 250 == 0 or i == len(keys):
                el = time.monotonic() - t0
                rate = i / max(el, 0.1)
                print(f"[r2-upload] {i}/{len(keys)} ok={ok} fail={len(failed)} MB={total_b/(1024*1024):.1f} rate={rate:.1f}/s", flush=True)

    if failed:
        print(f"[ERROR] {len(failed)} failed: {failed[:5]}", file=sys.stderr)
        return 1

    # Spot-verify 8 live CDN URLs (with cache-bust query so we hit fresh R2 origin)
    step = max(1, len(keys) // 8)
    samples = [keys[i] for i in range(0, len(keys), step)][:8]
    mismatches = []
    cb = int(time.time())
    for k in samples:
        local_sz = (PUBLIC_DIR / k).stat().st_size
        req = urllib.request.Request(f"{CDN_ORIGIN}/{k}?cb={cb}", method="HEAD", headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=10) as resp:
            r2_sz = int(resp.headers.get("Content-Length") or -1)
        if r2_sz != local_sz:
            mismatches.append((k, local_sz, r2_sz))
    if mismatches:
        print(f"[ERROR] Live CDN mismatches: {mismatches}", file=sys.stderr)
        return 1
    print(f"[r2-upload] PASS {ok}/{len(keys)} uploaded ({total_b/(1024*1024):.2f} MB) + {len(samples)}/{len(samples)} live CDN parity OK.", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
