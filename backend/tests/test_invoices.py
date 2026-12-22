from datetime import date
from decimal import Decimal

import pytest
from django.conf import settings

from apps.invoicing.models import Customer, Invoice, Organization
from apps.invoicing.zatca import decode_tlv

pytestmark = pytest.mark.django_db

LINE = {"description_en": "Hosting", "quantity": "2", "unit_price": "100.00"}


def make(client, **extra):
    body = {"kind": "simplified", "line_items": [LINE], **extra}
    res = client.post("/api/invoices/", body, format="json")
    assert res.status_code == 201, res.data
    return res.data


def test_totals_vat_and_rounding(client_):
    inv = make(
        client_,
        line_items=[
            {"description_en": "A", "quantity": "3", "unit_price": "33.33", "discount": "0.99"},
            {"description_en": "Export", "quantity": "1", "unit_price": "500", "vat_category": "Z"},
            {
                "description_en": "Insurance",
                "quantity": "1",
                "unit_price": "80",
                "vat_category": "E",
            },
        ],
    )
    assert inv["subtotal"] == "679.99"
    assert inv["discount_total"] == "0.99"
    assert inv["vat_total"] == "14.85"  # 15% of 99.00 only; zero-rated and exempt carry no VAT
    assert inv["total"] == "693.85"
    assert [ln["vat_rate"] for ln in inv["lines"]] == ["15.00", "0.00", "0.00"]


def test_discount_larger_than_line_is_rejected(client_):
    res = client_.post(
        "/api/invoices/", {"line_items": [{**LINE, "discount": "999"}]}, format="json"
    )
    assert res.status_code == 400


def test_issue_assigns_number_qr_and_hash_chain(client_, org):
    a = client_.post(f"/api/invoices/{make(client_)['id']}/issue/").data
    b = client_.post(f"/api/invoices/{make(client_)['id']}/issue/").data
    year = a["issued_at"][:4]
    assert a["number"] == f"INV-{year}-000001" and b["number"] == f"INV-{year}-000002"
    assert b["previous_hash"] == a["hash"] and len(a["hash"]) == 64
    qr = decode_tlv(a["qr_tlv"])
    assert qr[1] == "سحاب للتقنية" and qr[2] == org.vat_number
    assert qr[4] == "230.00" and qr[5] == "30.00"
    assert client_.get("/api/reports/chain/").data == {
        "valid": True,
        "checked": 2,
        "broken_at": None,
    }


def test_issued_invoice_is_immutable(client_):
    inv = client_.post(f"/api/invoices/{make(client_)['id']}/issue/").data
    assert (
        client_.patch(f"/api/invoices/{inv['id']}/", {"notes": "x"}, format="json").status_code
        == 400
    )
    assert client_.delete(f"/api/invoices/{inv['id']}/").status_code == 400
    assert client_.post(f"/api/invoices/{inv['id']}/issue/").status_code == 400


def test_tampering_breaks_the_chain(client_):
    for _ in range(3):
        client_.post(f"/api/invoices/{make(client_)['id']}/issue/")
    victim = Invoice.objects.order_by("sequence")[1]
    Invoice.objects.filter(pk=victim.pk).update(total=Decimal("1.00"))  # edit behind the API's back
    res = client_.get("/api/reports/chain/").data
    assert res["valid"] is False and res["broken_at"] == victim.number and res["checked"] == 1


def test_b2b_invoice_requires_customer_vat_number(client_, org, b2b_customer):
    cash = Customer.objects.create(org=org, name="Walk-in")
    bad = make(client_, kind="standard", customer=cash.id)
    assert client_.post(f"/api/invoices/{bad['id']}/issue/").status_code == 400
    good = make(client_, kind="standard", customer=b2b_customer.id)
    assert client_.post(f"/api/invoices/{good['id']}/issue/").status_code == 200


def test_drafts_can_be_edited_and_deleted(client_, product):
    inv = make(client_)
    res = client_.patch(
        f"/api/invoices/{inv['id']}/",
        {
            "line_items": [
                {
                    "product": product.id,
                    "description_en": "Hosting",
                    "quantity": "1",
                    "unit_price": "100",
                }
            ]
        },
        format="json",
    )
    assert res.status_code == 200 and res.data["total"] == "115.00"
    assert client_.delete(f"/api/invoices/{inv['id']}/").status_code == 204


def test_credit_note_full_and_partial_never_exceed_original(client_):
    inv = client_.post(f"/api/invoices/{make(client_)['id']}/issue/").data
    assert (
        client_.post(
            f"/api/invoices/{inv['id']}/credit-note/", {"reason": ""}, format="json"
        ).status_code
        == 400
    )
    part = client_.post(
        f"/api/invoices/{inv['id']}/credit-note/",
        {"reason": "Returned one", "line_items": [{**LINE, "quantity": "1"}]},
        format="json",
    )
    assert part.status_code == 201
    assert (
        part.data["kind"] == "credit"
        and part.data["number"].startswith("CN-")
        and part.data["total"] == "115.00"
    )
    assert part.data["original_number"] == inv["number"]
    too_much = client_.post(
        f"/api/invoices/{inv['id']}/credit-note/",
        {"reason": "again", "line_items": [LINE]},
        format="json",
    )
    assert too_much.status_code == 400
    assert client_.get(f"/api/invoices/{inv['id']}/").data["credited_total"] == "115.00"


def test_credit_note_cannot_target_a_draft(client_):
    inv = make(client_)
    assert (
        client_.post(
            f"/api/invoices/{inv['id']}/credit-note/", {"reason": "x"}, format="json"
        ).status_code
        == 400
    )


def test_mark_paid_only_after_issue(client_):
    inv = make(client_)
    assert client_.post(f"/api/invoices/{inv['id']}/mark-paid/").status_code == 400
    client_.post(f"/api/invoices/{inv['id']}/issue/")
    res = client_.post(f"/api/invoices/{inv['id']}/mark-paid/")
    assert res.status_code == 200 and res.data["status"] == "paid"


def test_qr_svg_endpoint(client_):
    inv = make(client_)
    assert client_.get(f"/api/invoices/{inv['id']}/qr/").status_code == 404
    client_.post(f"/api/invoices/{inv['id']}/issue/")
    res = client_.get(f"/api/invoices/{inv['id']}/qr/")
    assert (
        res.status_code == 200
        and res["Content-Type"] == "image/svg+xml"
        and b'xmlns="http://www.w3.org/2000/svg"' in res.content
    )


def test_vat_return_nets_credit_notes(client_):
    a = client_.post(f"/api/invoices/{make(client_)['id']}/issue/").data
    client_.post(
        f"/api/invoices/{make(client_, line_items=[{**LINE, 'vat_category': 'Z'}])['id']}/issue/"
    )
    client_.post(
        f"/api/invoices/{a['id']}/credit-note/",
        {"reason": "r", "line_items": [{**LINE, "quantity": "1"}]},
        format="json",
    )
    make(client_)  # drafts never count
    today = date.today().isoformat()
    rep = client_.get(f"/api/reports/vat-return/?start={today}&end={today}").data
    std = next(r for r in rep["rows"] if r["category"] == "S")
    zero = next(r for r in rep["rows"] if r["category"] == "Z")
    assert std == {
        **std,
        "sales": "200.00",
        "adjustments": "-100.00",
        "net": "100.00",
        "vat": "15.00",
    }
    assert zero["net"] == "200.00" and zero["vat"] == "0.00"
    assert rep["total_vat"] == "15.00" and rep["invoices"] == 2 and rep["credit_notes"] == 1
    assert client_.get("/api/reports/vat-return/?start=bad&end=x").status_code == 400


def test_vat_export_csv_escapes_formulas(client_, org):
    evil = Customer.objects.create(org=org, name='=HYPERLINK("http://x")')
    client_.post(f"/api/invoices/{make(client_, customer=evil.id)['id']}/issue/")
    today = date.today().isoformat()
    res = client_.get(f"/api/reports/vat-export.csv?start={today}&end={today}")
    body = res.content.decode("utf-8-sig")
    assert res.status_code == 200 and "'=HYPERLINK" in body and ",200.00,30.00,230.00" in body


def test_dashboard(client_):
    inv = client_.post(f"/api/invoices/{make(client_)['id']}/issue/").data
    make(client_)
    d = client_.get("/api/reports/dashboard/").data
    assert d["month_sales"] == "230.00" and d["outstanding"] == "230.00" and d["drafts"] == 1
    assert len(d["series"]) == 6 and d["series"][-1]["total"] == "230.00"
    client_.post(f"/api/invoices/{inv['id']}/mark-paid/")
    assert client_.get("/api/reports/dashboard/").data["outstanding_count"] == 0


def test_tenants_are_isolated(client_, django_user_model, api):
    inv = make(client_)
    other = django_user_model.objects.create_user(
        email="other@example.com", password="Str0ng-pass!"
    )
    Organization.objects.create(
        owner=other, name_en="Other", name_ar="آخر", vat_number="300000000000003"
    )
    Customer.objects.create(org=Organization.objects.get(owner=other), name="Theirs")
    api.force_authenticate(other)
    assert api.get(f"/api/invoices/{inv['id']}/").status_code == 404
    assert api.get("/api/invoices/").data["count"] == 0


def test_cannot_use_another_tenants_customer(client_, django_user_model):
    other = django_user_model.objects.create_user(email="o2@example.com", password="Str0ng-pass!")
    o = Organization.objects.create(
        owner=other, name_en="O", name_ar="و", vat_number="300000000000003"
    )
    theirs = Customer.objects.create(org=o, name="Theirs")
    res = client_.post(
        "/api/invoices/", {"customer": theirs.id, "line_items": [LINE]}, format="json"
    )
    assert res.status_code == 400


def test_org_setup_validates_vat_number(api, user):
    api.force_authenticate(user)
    assert api.get("/api/org/").status_code == 404
    bad = api.put("/api/org/", {"name_en": "X", "name_ar": "س", "vat_number": "123"}, format="json")
    assert bad.status_code == 400
    ok = api.put(
        "/api/org/",
        {"name_en": "X", "name_ar": "س", "vat_number": "300000000000003", "invoice_prefix": "inv1"},
        format="json",
    )
    assert ok.status_code == 201 and ok.data["invoice_prefix"] == "INV1"
    assert (
        api.put("/api/org/", {**ok.data, "invoice_prefix": "A-B"}, format="json").status_code == 400
    )


def test_requires_authentication(api):
    assert api.get("/api/invoices/").status_code == 401


def test_auth_cookies_are_httponly(api):
    res = api.post(
        "/api/auth/register/", {"email": "n@example.com", "password": "Str0ng-pass!"}, format="json"
    )
    assert res.status_code == 201 and res.cookies[settings.JWT_ACCESS_COOKIE]["httponly"]
