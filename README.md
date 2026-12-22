<div align="center">

# Fatoora · فاتورة

**ZATCA-ready VAT e-invoicing for Saudi businesses — bilingual Arabic/English, RTL-first.**

نظام فوترة إلكترونية متوافق مع متطلبات المرحلة الأولى من هيئة الزكاة والضريبة والجمارك، بواجهة عربية وإنجليزية.

[![CI](https://github.com/AnasAbuNahel/Fatoora/actions/workflows/ci.yml/badge.svg)](https://github.com/AnasAbuNahel/Fatoora/actions/workflows/ci.yml)
![Django](https://img.shields.io/badge/Django-5.1-0b3d2e) ![React](https://img.shields.io/badge/React-18-0b3d2e) ![TypeScript](https://img.shields.io/badge/TypeScript-5.6-0b3d2e) ![Tests](https://img.shields.io/badge/tests-29-1f7a4d)

<img src="docs/screenshots/05-invoice-ar.webp" alt="Bilingual tax invoice with the ZATCA QR code" width="860" />

</div>

## Why this project

From December 2021 every VAT-registered business in Saudi Arabia must issue electronic invoices, and Phase 2 is being rolled out to more taxpayers each wave. Fatoora covers the part every business needs on day one: correct VAT maths, the ZATCA QR code, gap-free numbering, locked invoices with credit notes, and a VAT return your accountant can file from.

## Features

| | |
|---|---|
| **ZATCA Phase 1 QR code** | Base64 TLV with the five required fields (seller, VAT number, timestamp, total, VAT). Verified byte-for-byte against ZATCA's published sample. |
| **Simplified & standard invoices** | B2C simplified tax invoices and B2B tax invoices; B2B is blocked until the buyer has a valid VAT number. |
| **15% / zero-rated / exempt** | Per-line VAT category, discounts, half-up rounding per line — the same maths on server and client. |
| **Gap-free numbering** | Numbers are assigned only on issue, under a row lock, so concurrent issuing can never duplicate or skip (tested with 8 parallel workers on PostgreSQL). |
| **Tamper-evident hash chain** | Each issued document stores SHA-256 of its content plus the previous hash. One click re-verifies the whole chain and names the first broken document. |
| **Immutable issued invoices** | Issued invoices can't be edited or deleted (API and Django admin). Corrections go through credit notes, which can never exceed the original. |
| **VAT return** | Sales by category, credit-note adjustments and output VAT for any period, with quarter presets and a CSV export (Excel-safe UTF-8, formula-injection escaped). |
| **Printable bilingual invoice** | A4 print/PDF layout with Arabic and English labels, as Saudi invoices are expected to be. |
| **Arabic & English, light & dark** | Full RTL/LTR switch, IBM Plex Sans Arabic, tabular numerals, preferences remembered. |

## Screenshots

| Dashboard (Arabic) | VAT return |
|---|---|
| <img src="docs/screenshots/02-dashboard-ar.webp" alt="Dashboard" /> | <img src="docs/screenshots/07-vat-ar.webp" alt="VAT return" /> |
| **Invoice editor with live totals** | **English, dark mode** |
| <img src="docs/screenshots/04-editor-ar.webp" alt="Invoice editor" /> | <img src="docs/screenshots/09-invoice-en-dark.webp" alt="Credit note in English dark mode" /> |
| **Sign-in** | **Mobile** |
| <img src="docs/screenshots/01-auth-ar.webp" alt="Sign-in page" /> | <img src="docs/screenshots/10-mobile.webp" alt="Mobile invoice list" width="260" /> |

## Architecture

```
frontend/  React 18 + TypeScript + Vite + Tailwind 4 + React Query + Recharts
backend/   Django 5.1 + DRF, JWT in httpOnly cookies, PostgreSQL
  apps/invoicing/
    zatca.py     TLV encoder/decoder, hash function (pure, unit-tested)
    services.py  line maths, issue (row-locked numbering + hash chain), credit notes, payments
    reports.py   VAT return and dashboard aggregates
    views.py     REST API, QR SVG, CSV export, chain verification
```

**Security:** JWT in httpOnly cookies with CSRF double-submit; every query is scoped to the signed-in user's organisation (cross-tenant access returns 404 and is tested); throttled auth; strict CSP, `X-Frame-Options: DENY` and `nosniff` from nginx; non-root containers.

## Run it

```bash
docker compose up --build
```

Open http://localhost:8080 and choose **Try the demo account** (`demo@fatoora.dev` / `DemoPass123!`), which is seeded with six months of invoices and credit notes. Set `SEED_DEMO=0` to start empty.

<details>
<summary>Local development</summary>

```bash
cd backend && python -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env            # then point DATABASE_URL at your Postgres or sqlite:///db.sqlite3
python manage.py migrate && python manage.py seed_demo
python manage.py runserver

cd ../frontend && npm ci && npm run dev   # http://localhost:5179
```

API docs: http://localhost:8000/api/docs/
</details>

## Tests

```bash
cd backend && pytest          # 25 tests; the concurrency test runs when DATABASE_URL is PostgreSQL
cd frontend && npm test       # VAT maths parity, VAT periods, Arabic/English key parity
```

CI runs lint, migrations check, the full suite on PostgreSQL 16, the frontend build and the Docker build on every push.

## Scope and compliance note

Fatoora implements **ZATCA Phase 1 (generation)**: compliant invoice content and the TLV QR code. **Phase 2 (integration)** additionally requires UBL 2.1 XML, a cryptographic stamp from a certificate that ZATCA issues to the taxpayer after onboarding, and clearance or reporting through ZATCA's API. Those need the business's own ZATCA credentials, so they are not included; the hash chain and immutable records are designed so that layer can be added. Fatoora is a portfolio project, not certified software. Check current ZATCA requirements before using it for real filings.

---

<div dir="rtl">

## بالعربية

**فاتورة** نظام لإصدار الفواتير الضريبية للمنشآت في السعودية:

- رمز QR وفق المرحلة الأولى من متطلبات الهيئة (ترميز TLV بصيغة Base64)، مطابق للعينة الرسمية.
- فواتير مبسطة للأفراد وفواتير ضريبية للمنشآت، مع ضريبة 15% وبنود بنسبة صفرية ومعفاة.
- ترقيم متسلسل بلا فجوات حتى مع الإصدار المتزامن، وسلسلة بصمات SHA-256 تكشف أي تعديل.
- الفاتورة المصدرة مقفلة، والتصحيح يتم بإشعار دائن لا يتجاوز قيمة الفاتورة الأصلية.
- إقرار ضريبي حسب الفترة مع تصدير CSV، وفاتورة قابلة للطباعة باللغتين.
- واجهة عربية وإنجليزية مع الوضعين الليلي والنهاري.

**ملاحظة:** المرحلة الثانية (الربط مع منصة فاتورة) تتطلب تسجيل المنشأة لدى الهيئة والحصول على شهادة التوقيع الخاصة بها، لذلك لم تُضمَّن في هذا المشروع.

</div>

---

Built by **Anas Abu Nahel** — Full-Stack Developer (React · Django · Flask) · [Portfolio](https://anasabunahel.github.io/portfolio/) · [LinkedIn](https://www.linkedin.com/in/anas-abu-nahel-000188216) · [WhatsApp](https://wa.me/972566838121)
