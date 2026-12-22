"""ZATCA (Saudi e-invoicing) helpers.

Phase 1 ("generation") requires simplified tax invoices to carry a QR code whose
content is a Base64-encoded TLV (tag-length-value) structure with five fields:

    1 seller name, 2 seller VAT number, 3 invoice timestamp,
    4 invoice total including VAT, 5 VAT total

Phase 2 ("integration") additionally requires UBL 2.1 XML, cryptographic stamps
issued by ZATCA after the taxpayer onboards, and clearance/reporting through the
Fatoora API. That needs the business's own ZATCA credentials, so it is out of scope
here; the hash chain below prepares invoices for it but is not a ZATCA signature.
"""

from __future__ import annotations

import base64
import hashlib
import json
from datetime import UTC, datetime
from decimal import Decimal

TAG_SELLER = 1
TAG_VAT_NUMBER = 2
TAG_TIMESTAMP = 3
TAG_TOTAL = 4
TAG_VAT = 5
MAX_TLV_VALUE = 255  # each value's length must fit in one byte


def _tlv(tag: int, value: str) -> bytes:
    data = value.encode("utf-8")
    if len(data) > MAX_TLV_VALUE:
        raise ValueError(f"TLV field {tag} is longer than {MAX_TLV_VALUE} bytes")
    return bytes([tag, len(data)]) + data


def qr_tlv(seller: str, vat_number: str, timestamp: datetime, total: Decimal, vat: Decimal) -> str:
    payload = b"".join(
        [
            _tlv(TAG_SELLER, seller),
            _tlv(TAG_VAT_NUMBER, vat_number),
            _tlv(TAG_TIMESTAMP, timestamp.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")),
            _tlv(TAG_TOTAL, f"{total:.2f}"),
            _tlv(TAG_VAT, f"{vat:.2f}"),
        ]
    )
    return base64.b64encode(payload).decode("ascii")


def decode_tlv(b64: str) -> dict[int, str]:
    raw = base64.b64decode(b64)
    out, i = {}, 0
    while i < len(raw):
        tag, length = raw[i], raw[i + 1]
        out[tag] = raw[i + 2 : i + 2 + length].decode("utf-8")
        i += 2 + length
    return out


def invoice_hash(fields: dict, previous_hash: str) -> str:
    """SHA-256 over a canonical JSON of the invoice plus the previous hash (tamper evidence)."""
    canonical = json.dumps({**fields, "previous_hash": previous_hash}, sort_keys=True, default=str)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()
