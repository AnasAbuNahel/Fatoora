"""Invoice calculations and lifecycle.

Issued invoices are immutable; corrections use credit notes.
"""

from __future__ import annotations

from decimal import ROUND_HALF_UP, Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import Invoice, InvoiceLine, Organization, VatCategory
from .zatca import invoice_hash, qr_tlv

CENT = Decimal("0.01")
STANDARD_RATE = Decimal("15.00")
RATES = {
    VatCategory.STANDARD: STANDARD_RATE,
    VatCategory.ZERO: Decimal("0"),
    VatCategory.EXEMPT: Decimal("0"),
}
NUMBER_WIDTH = 6


def money(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def compute_line(line: InvoiceLine) -> None:
    gross = money(line.quantity * line.unit_price)
    if line.discount > gross:
        raise ValidationError({"lines": "A discount can't be larger than the line amount."})
    line.vat_rate = RATES[VatCategory(line.vat_category)]
    line.net_amount = gross - line.discount
    line.vat_amount = money(line.net_amount * line.vat_rate / 100)


def recompute_totals(invoice: Invoice) -> Invoice:
    lines = list(invoice.lines.all())
    invoice.subtotal = sum((money(ln.quantity * ln.unit_price) for ln in lines), Decimal("0"))
    invoice.discount_total = sum((ln.discount for ln in lines), Decimal("0"))
    invoice.vat_total = sum((ln.vat_amount for ln in lines), Decimal("0"))
    invoice.total = invoice.subtotal - invoice.discount_total + invoice.vat_total
    invoice.save(update_fields=["subtotal", "discount_total", "vat_total", "total"])
    return invoice


@transaction.atomic
def replace_lines(invoice: Invoice, lines: list[dict]) -> Invoice:
    if invoice.is_locked:
        raise ValidationError(
            {"detail": "Issued invoices can't be changed. Create a credit note instead."}
        )
    invoice.lines.all().delete()
    for i, data in enumerate(lines):
        line = InvoiceLine(invoice=invoice, position=i, **data)
        compute_line(line)
        line.save()
    return recompute_totals(invoice)


def hash_of(invoice: Invoice) -> str:
    return invoice_hash(
        {
            "number": invoice.number,
            "issued_at": invoice.issued_at.isoformat(),
            "total": f"{invoice.total:.2f}",
            "vat": f"{invoice.vat_total:.2f}",
            "seller_vat": invoice.org.vat_number,
            "lines": [
                [
                    ln.description_en,
                    f"{ln.quantity:.3f}",
                    f"{ln.unit_price:.2f}",
                    f"{ln.discount:.2f}",
                    ln.vat_category,
                ]
                for ln in invoice.lines.all()
            ],
        },
        invoice.previous_hash,
    )


@transaction.atomic
def issue(invoice: Invoice, at=None) -> Invoice:
    """Assigns the next gap-free number, freezes the QR code and links the hash chain."""
    invoice = Invoice.objects.select_for_update().get(pk=invoice.pk)
    if invoice.status != Invoice.Status.DRAFT:
        raise ValidationError({"detail": "This invoice is already issued."})
    if not invoice.lines.exists():
        raise ValidationError({"detail": "Add at least one line before issuing."})
    if invoice.kind == Invoice.Kind.STANDARD and not (
        invoice.customer and invoice.customer.vat_number
    ):
        raise ValidationError({"customer": "A B2B tax invoice needs a customer with a VAT number."})

    # Lock the organisation row: concurrent issues queue here, so numbers never repeat or skip.
    org = Organization.objects.select_for_update().get(pk=invoice.org_id)
    prefix = "CN" if invoice.kind == Invoice.Kind.CREDIT else org.invoice_prefix
    now = at or timezone.now()
    invoice.sequence = org.next_number
    invoice.number = f"{prefix}-{now:%Y}-{org.next_number:0{NUMBER_WIDTH}d}"
    invoice.issued_at = now
    invoice.status = Invoice.Status.ISSUED
    invoice.qr_tlv = qr_tlv(
        org.name_ar or org.name_en, org.vat_number, now, invoice.total, invoice.vat_total
    )
    invoice.previous_hash = org.last_invoice_hash
    invoice.hash = hash_of(invoice)
    invoice.save()
    org.next_number += 1
    org.last_invoice_hash = invoice.hash
    org.save(update_fields=["next_number", "last_invoice_hash"])
    return invoice


@transaction.atomic
def credit_note(
    original: Invoice, reason: str, lines: list[dict] | None = None, at=None
) -> Invoice:
    """Creates and issues a credit note (full by default, or for the given lines)."""
    if original.status == Invoice.Status.DRAFT or original.kind == Invoice.Kind.CREDIT:
        raise ValidationError({"detail": "Credit notes can only reference an issued invoice."})
    if not reason.strip():
        raise ValidationError({"reason": "A reason is required for a credit note."})
    note = Invoice.objects.create(
        org=original.org,
        kind=Invoice.Kind.CREDIT,
        customer=original.customer,
        original=original,
        reason=reason.strip()[:255],
    )
    if lines is None:
        lines = [
            {
                "description_en": ln.description_en,
                "description_ar": ln.description_ar,
                "quantity": ln.quantity,
                "unit_price": ln.unit_price,
                "discount": ln.discount,
                "vat_category": ln.vat_category,
            }
            for ln in original.lines.all()
        ]
    replace_lines(note, lines)
    already = sum(
        (c.total for c in original.credit_notes.exclude(pk=note.pk).exclude(status="draft")),
        Decimal("0"),
    )
    if note.total + already > original.total:
        raise ValidationError({"lines": "Credit notes can't exceed the original invoice total."})
    return issue(note, at=at)


@transaction.atomic
def mark_paid(invoice: Invoice) -> Invoice:
    invoice = Invoice.objects.select_for_update().get(pk=invoice.pk)
    if invoice.status != Invoice.Status.ISSUED or invoice.kind == Invoice.Kind.CREDIT:
        raise ValidationError({"detail": "Only issued invoices can be marked as paid."})
    invoice.status = Invoice.Status.PAID
    invoice.paid_at = timezone.now()
    invoice.save(update_fields=["status", "paid_at"])
    return invoice
