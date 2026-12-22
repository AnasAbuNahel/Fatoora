from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator, RegexValidator
from django.db import models

VAT_NUMBER = RegexValidator(
    r"^3\d{13}3$", "A Saudi VAT number has 15 digits and starts and ends with 3."
)


class VatCategory(models.TextChoices):
    STANDARD = "S", "Standard rate (15%)"
    ZERO = "Z", "Zero rated (0%)"
    EXEMPT = "E", "Exempt"


class Organization(models.Model):
    """The seller: one per user account."""

    owner = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="org"
    )
    name_en = models.CharField(max_length=150)
    name_ar = models.CharField(max_length=150)
    vat_number = models.CharField(max_length=15, validators=[VAT_NUMBER])
    cr_number = models.CharField("Commercial registration", max_length=20, blank=True)
    address_en = models.CharField(max_length=255, blank=True)
    address_ar = models.CharField(max_length=255, blank=True)
    invoice_prefix = models.CharField(max_length=10, default="INV")
    next_number = models.PositiveIntegerField(default=1)  # gap-free counter, row-locked on issue
    last_invoice_hash = models.CharField(max_length=64, blank=True)

    def __str__(self) -> str:
        return self.name_en


class Customer(models.Model):
    org = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="customers")
    name = models.CharField(max_length=150)
    vat_number = models.CharField(max_length=15, blank=True, validators=[VAT_NUMBER])
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=30, blank=True)
    address = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=80, blank=True)

    class Meta:
        ordering = ("name",)

    def __str__(self) -> str:
        return self.name


class Product(models.Model):
    org = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="products")
    name_en = models.CharField(max_length=150)
    name_ar = models.CharField(max_length=150)
    unit_price = models.DecimalField(
        max_digits=12, decimal_places=2, validators=[MinValueValidator(Decimal("0"))]
    )
    vat_category = models.CharField(
        max_length=1, choices=VatCategory.choices, default=VatCategory.STANDARD
    )
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ("name_en",)


class Invoice(models.Model):
    class Kind(models.TextChoices):
        SIMPLIFIED = "simplified", "Simplified tax invoice (B2C)"
        STANDARD = "standard", "Tax invoice (B2B)"
        CREDIT = "credit", "Credit note"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        ISSUED = "issued", "Issued"
        PAID = "paid", "Paid"

    org = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="invoices")
    kind = models.CharField(max_length=10, choices=Kind.choices, default=Kind.SIMPLIFIED)
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.DRAFT)
    number = models.CharField(max_length=30, blank=True)  # assigned only when issued
    sequence = models.PositiveIntegerField(null=True, blank=True)  # position in the hash chain
    customer = models.ForeignKey(Customer, on_delete=models.PROTECT, null=True, blank=True)
    original = models.ForeignKey(
        "self", on_delete=models.PROTECT, null=True, blank=True, related_name="credit_notes"
    )  # for credit notes
    reason = models.CharField(max_length=255, blank=True)  # credit note reason
    notes = models.CharField(max_length=500, blank=True)
    issued_at = models.DateTimeField(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    subtotal = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0"))
    discount_total = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0"))
    vat_total = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0"))
    total = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0"))
    qr_tlv = models.TextField(blank=True)  # ZATCA Phase-1 base64 TLV, frozen at issue
    hash = models.CharField(max_length=64, blank=True)  # SHA-256 of the issued invoice
    previous_hash = models.CharField(max_length=64, blank=True)  # chain to the previous one
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at",)
        constraints = [
            models.UniqueConstraint(
                fields=["org", "number"],
                condition=~models.Q(number=""),
                name="unique_invoice_number",
            ),
            models.UniqueConstraint(fields=["org", "sequence"], name="unique_invoice_sequence"),
        ]
        indexes = [models.Index(fields=["org", "status", "issued_at"])]

    @property
    def is_locked(self) -> bool:
        return self.status != self.Status.DRAFT


class InvoiceLine(models.Model):
    invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE, related_name="lines")
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True)
    description_en = models.CharField(max_length=200)
    description_ar = models.CharField(max_length=200, blank=True)
    quantity = models.DecimalField(
        max_digits=12, decimal_places=3, validators=[MinValueValidator(Decimal("0.001"))]
    )
    unit_price = models.DecimalField(
        max_digits=12, decimal_places=2, validators=[MinValueValidator(Decimal("0"))]
    )
    discount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0"))
    vat_category = models.CharField(
        max_length=1, choices=VatCategory.choices, default=VatCategory.STANDARD
    )
    vat_rate = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("15.00"))
    net_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0"))
    vat_amount = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0"))
    position = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ("position", "id")
