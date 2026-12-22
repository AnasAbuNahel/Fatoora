"""VAT return figures and dashboard metrics, computed from issued documents only."""

from __future__ import annotations

from datetime import date, datetime, time, timedelta
from decimal import Decimal

from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncMonth
from django.utils import timezone

from .models import Invoice, InvoiceLine, Organization, VatCategory

ZERO = Decimal("0")
ISSUED = ~Q(invoice__status=Invoice.Status.DRAFT)
MONTHS_ON_DASHBOARD = 6


def fmt(value) -> str:
    return f"{(value or ZERO):.2f}"


def _bounds(start: date, end: date) -> tuple[datetime, datetime]:
    tz = timezone.get_current_timezone()
    return (
        timezone.make_aware(datetime.combine(start, time.min), tz),
        timezone.make_aware(datetime.combine(end + timedelta(days=1), time.min), tz),
    )


def vat_return(org: Organization, start: date, end: date) -> dict:
    """Sales by VAT category, net of credit notes, in the shape of the ZATCA VAT return boxes."""
    lo, hi = _bounds(start, end)
    lines = InvoiceLine.objects.filter(
        ISSUED, invoice__org=org, invoice__issued_at__gte=lo, invoice__issued_at__lt=hi
    )
    rows = []
    for cat in VatCategory:
        base = lines.filter(vat_category=cat)
        sales = base.exclude(invoice__kind=Invoice.Kind.CREDIT).aggregate(
            n=Sum("net_amount"), v=Sum("vat_amount")
        )
        credits = base.filter(invoice__kind=Invoice.Kind.CREDIT).aggregate(
            n=Sum("net_amount"), v=Sum("vat_amount")
        )
        rows.append(
            {
                "category": cat.value,
                "label": cat.label,
                "sales": fmt(sales["n"]),
                "adjustments": fmt(-(credits["n"] or ZERO)),
                "net": fmt((sales["n"] or ZERO) - (credits["n"] or ZERO)),
                "vat": fmt((sales["v"] or ZERO) - (credits["v"] or ZERO)),
            }
        )
    docs = Invoice.objects.filter(org=org, issued_at__gte=lo, issued_at__lt=hi).exclude(
        status="draft"
    )
    return {
        "period": {"start": start.isoformat(), "end": end.isoformat()},
        "rows": rows,
        "total_net": fmt(sum((Decimal(r["net"]) for r in rows), ZERO)),
        "total_vat": fmt(sum((Decimal(r["vat"]) for r in rows), ZERO)),
        "invoices": docs.exclude(kind=Invoice.Kind.CREDIT).count(),
        "credit_notes": docs.filter(kind=Invoice.Kind.CREDIT).count(),
    }


def dashboard(org: Organization) -> dict:
    issued = Invoice.objects.filter(org=org).exclude(status="draft")
    sales = issued.exclude(kind=Invoice.Kind.CREDIT)
    credits = issued.filter(kind=Invoice.Kind.CREDIT)
    now = timezone.localtime()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    def total(qs, field="total"):
        return qs.aggregate(s=Sum(field))["s"] or ZERO

    back = month_start.month - MONTHS_ON_DASHBOARD  # months are 1-based; step back 5 for 6 buckets
    first_month = month_start.replace(year=month_start.year + (back // 12), month=back % 12 + 1)
    monthly = {
        (r["m"].year, r["m"].month): r
        for r in sales.filter(issued_at__gte=first_month)
        .annotate(m=TruncMonth("issued_at"))
        .values("m")
        .annotate(total=Sum("total"), vat=Sum("vat_total"), n=Count("id"))
    }
    series, cursor = [], first_month
    for _ in range(MONTHS_ON_DASHBOARD):
        r = monthly.get((cursor.year, cursor.month), {})
        series.append(
            {
                "month": f"{cursor:%Y-%m}",
                "total": fmt(r.get("total")),
                "vat": fmt(r.get("vat")),
                "count": r.get("n", 0),
            }
        )
        cursor = (cursor + timedelta(days=32)).replace(day=1)

    unpaid = sales.filter(status=Invoice.Status.ISSUED)
    return {
        "month_sales": fmt(
            total(sales.filter(issued_at__gte=month_start))
            - total(credits.filter(issued_at__gte=month_start))
        ),
        "month_vat": fmt(
            total(sales.filter(issued_at__gte=month_start), "vat_total")
            - total(credits.filter(issued_at__gte=month_start), "vat_total")
        ),
        "outstanding": fmt(total(unpaid)),
        "outstanding_count": unpaid.count(),
        "drafts": Invoice.objects.filter(org=org, status="draft").count(),
        "series": series,
        "top_customers": [
            {"name": r["customer__name"], "total": fmt(r["s"])}
            for r in sales.exclude(customer=None)
            .values("customer__name")
            .annotate(s=Sum("total"))
            .order_by("-s")[:5]
        ],
    }
