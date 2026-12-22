from datetime import UTC, datetime
from decimal import Decimal

import pytest

from apps.invoicing.zatca import decode_tlv, invoice_hash, qr_tlv


def test_tlv_matches_the_zatca_reference_layout():
    b64 = qr_tlv(
        "Bobs Records",
        "310122393500003",
        datetime(2022, 4, 25, 15, 30, 0, tzinfo=UTC),
        Decimal("1000.00"),
        Decimal("150.00"),
    )
    # Same five fields as ZATCA's published sample, tag + one-byte length + UTF-8 value.
    assert b64 == (
        "AQxCb2JzIFJlY29yZHMCDzMxMDEyMjM5MzUwMDAwMwMUMjAyMi0wNC0yNVQxNTozMDowMFoEBzEwMDAuMDAFBjE1MC4wMA=="
    )


def test_tlv_round_trips_arabic_and_counts_bytes_not_characters():
    b64 = qr_tlv(
        "شركة سحاب",
        "399999999900003",
        datetime(2026, 1, 1, tzinfo=UTC),
        Decimal("115"),
        Decimal("15"),
    )
    fields = decode_tlv(b64)
    assert fields == {
        1: "شركة سحاب",
        2: "399999999900003",
        3: "2026-01-01T00:00:00Z",
        4: "115.00",
        5: "15.00",
    }
    import base64

    assert base64.b64decode(b64)[1] == len("شركة سحاب".encode())  # 17 bytes, 9 characters


def test_timestamp_is_normalised_to_utc():
    from zoneinfo import ZoneInfo

    riyadh = datetime(2026, 3, 1, 12, 0, tzinfo=ZoneInfo("Asia/Riyadh"))
    assert (
        decode_tlv(qr_tlv("A", "399999999900003", riyadh, Decimal(1), Decimal(0)))[3]
        == "2026-03-01T09:00:00Z"
    )


def test_tlv_rejects_values_longer_than_one_length_byte():
    with pytest.raises(ValueError):
        qr_tlv("x" * 256, "399999999900003", datetime.now(UTC), Decimal(1), Decimal(0))


def test_hash_depends_on_previous_hash():
    assert invoice_hash({"n": 1}, "") != invoice_hash({"n": 1}, "abc")
