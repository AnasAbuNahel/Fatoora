"""Creates a demo business with six months of invoices: python manage.py seed_demo"""

import random
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.invoicing import services
from apps.invoicing.models import Customer, Invoice, Organization, Product

DEMO_EMAIL = "demo@fatoora.dev"
DEMO_PASSWORD = "DemoPass123!"
DAYS = 180
INVOICES = 70

CUSTOMERS = [
    ("شركة النور التجارية", "310122393500003", "Riyadh", "حي العليا، الرياض"),
    ("فندق وردة الصحراء", "300075588700003", "Jeddah", "طريق الكورنيش، جدة"),
    ("مقاولات نجد", "311045667800003", "Riyadh", "حي الملقا، الرياض"),
    ("Gulf Coast Clinics", "302211334400003", "Dammam", "King Saud St, Dammam"),
    ("عميل نقدي", "", "Riyadh", ""),
]
PRODUCTS = [
    ("Website maintenance (monthly)", "صيانة موقع إلكتروني (شهري)", "1500.00", "S"),
    ("Mobile app development sprint", "دورة تطوير تطبيق جوال", "12000.00", "S"),
    ("Cloud hosting plan", "باقة استضافة سحابية", "450.00", "S"),
    ("POS terminal", "جهاز نقاط بيع", "2300.00", "S"),
    ("Staff training day", "يوم تدريب موظفين", "3200.00", "S"),
    ("Export shipment handling", "تجهيز شحنة تصدير", "5000.00", "Z"),
    ("Health insurance brokerage", "وساطة تأمين صحي", "800.00", "E"),
]


class Command(BaseCommand):
    help = "Seed a demo organisation with customers, products and issued invoices."

    @transaction.atomic
    def handle(self, *args, **options):
        rng = random.Random(7)  # noqa: S311 - deterministic demo data, not security
        User = get_user_model()
        user, created = User.objects.get_or_create(
            email=DEMO_EMAIL, defaults={"full_name": "Demo Owner"}
        )
        if not created and Organization.objects.filter(owner=user).exists():
            self.stdout.write("Demo data already exists.")
            return
        user.set_password(DEMO_PASSWORD)
        user.save()
        org = Organization.objects.create(
            owner=user,
            name_en="Sahab Tech Solutions",
            name_ar="شركة سحاب للحلول التقنية",
            vat_number="399999999900003",
            cr_number="1010101010",
            address_en="King Fahd Rd, Al Olaya, Riyadh 12211",
            address_ar="طريق الملك فهد، العليا، الرياض 12211",
            invoice_prefix="INV",
        )
        customers = [
            Customer.objects.create(org=org, name=name, vat_number=vat, city=city, address=address)
            for name, vat, city, address in CUSTOMERS
        ]
        products = [
            Product.objects.create(
                org=org, name_en=en, name_ar=ar, unit_price=Decimal(p), vat_category=c
            )
            for en, ar, p, c in PRODUCTS
        ]
        start = timezone.now() - timedelta(days=DAYS)
        moments = sorted(
            start + timedelta(minutes=rng.randint(0, DAYS * 24 * 60)) for _ in range(INVOICES)
        )
        for i, at in enumerate(moments):
            customer = rng.choice(customers)
            inv = Invoice.objects.create(
                org=org,
                customer=customer,
                kind=Invoice.Kind.STANDARD if customer.vat_number else Invoice.Kind.SIMPLIFIED,
            )
            lines = []
            for p in rng.sample(products, rng.randint(1, 3)):
                qty = Decimal(rng.randint(1, 4))
                lines.append(
                    {
                        "product": p,
                        "description_en": p.name_en,
                        "description_ar": p.name_ar,
                        "quantity": qty,
                        "unit_price": p.unit_price,
                        "vat_category": p.vat_category,
                        "discount": Decimal("100.00") if rng.random() < 0.2 else Decimal("0"),
                    }
                )
            services.replace_lines(inv, lines)
            inv = services.issue(inv, at=at)
            if at < timezone.now() - timedelta(days=20) and rng.random() < 0.85:
                inv = services.mark_paid(inv)
            if i % 17 == 5:
                services.credit_note(
                    inv,
                    "Service partially cancelled / إلغاء جزئي للخدمة",
                    [{**lines[0], "quantity": Decimal("1"), "product": None}],
                    at=min(at + timedelta(days=2), timezone.now()),
                )
        draft = Invoice.objects.create(
            org=org,
            customer=customers[0],
            kind=Invoice.Kind.STANDARD,
            notes="Draft — review before issuing",
        )
        services.replace_lines(
            draft,
            [
                {
                    "description_en": products[1].name_en,
                    "description_ar": products[1].name_ar,
                    "quantity": Decimal("1"),
                    "unit_price": products[1].unit_price,
                }
            ],
        )
        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {INVOICES} invoices. Sign in as {DEMO_EMAIL} / {DEMO_PASSWORD}"
            )
        )
