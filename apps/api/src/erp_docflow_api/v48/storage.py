"""S3 original storage. Opaque immutable keys and verified bytes, never ETag."""

import hashlib
import os
from functools import lru_cache
from urllib.parse import urlparse

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError

MAX_BYTES = 20 * 1024 * 1024


@lru_cache
def client():
    endpoint = os.environ["DOCFLOW_V48_S3_ENDPOINT"]
    if urlparse(endpoint).hostname not in ("127.0.0.1", "localhost", "::1"):
        raise RuntimeError("V48_STORAGE_MUST_BE_LOOPBACK")
    return boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=os.environ["DOCFLOW_V48_S3_USER"],
        aws_secret_access_key=os.environ["DOCFLOW_V48_S3_PASSWORD"],
        region_name="us-east-1",
        config=Config(
            signature_version="s3v4",
            connect_timeout=5,
            read_timeout=20,
            retries={"max_attempts": 1},
            request_checksum_calculation="when_required",
            response_checksum_validation="when_required",
        ),
    )


def bucket():
    return os.environ["DOCFLOW_V48_S3_BUCKET"]


def provision():
    try:
        client().head_bucket(Bucket=bucket())
    except ClientError as e:
        if e.response["ResponseMetadata"]["HTTPStatusCode"] != 404:
            raise
        client().create_bucket(Bucket=bucket())
    client().put_bucket_versioning(
        Bucket=bucket(), VersioningConfiguration={"Status": "Enabled"}
    )


def identify(data):
    if not data:
        raise ValueError("EMPTY_FILE")
    if len(data) > MAX_BYTES:
        raise ValueError("RESOURCE_LIMIT_EXCEEDED")
    if data.startswith(b"%PDF-"):
        return "application/pdf"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    raise ValueError("UNSUPPORTED_FORMAT")


def read_verified(key, expected_hash, expected_size):
    if expected_size > MAX_BYTES or expected_size <= 0:
        raise ValueError("RESOURCE_LIMIT_EXCEEDED")
    result = client().get_object(Bucket=bucket(), Key=key)
    stream = result["Body"]
    try:
        data = stream.read(MAX_BYTES + 1)
    finally:
        stream.close()
    if len(data) != expected_size or hashlib.sha256(data).hexdigest() != expected_hash:
        raise ValueError("STORAGE_INTEGRITY_MISMATCH")
    return data


def put_verified(key, data, mime):
    sha = hashlib.sha256(data).hexdigest()
    try:
        client().put_object(
            Bucket=bucket(), Key=key, Body=data, ContentType=mime, IfNoneMatch="*"
        )
    except ClientError as e:
        if e.response["ResponseMetadata"]["HTTPStatusCode"] not in (409, 412):
            raise
    # Existing candidate is never overwritten; an interrupted attempt can resume.
    read_verified(key, sha, len(data))
    return sha
