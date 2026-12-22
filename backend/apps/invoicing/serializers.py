from decimal import Decimal

from rest_framework import serializers

from .models import Customer, Invoice, InvoiceLine, Organization, Product, VatCategory


class OrganizationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Organization
        fields = (
            "name_en",
            "name_ar",
            "vat_number",
            "cr_number",
            "address_en",
            "address_ar",
            "invoice_prefix",
            "next_number",
        )
        read_only_fields = ("next_number",)

    def validate_invoice_prefix(self, value: str) -> str:
        if not value.isalnum():
            raise serializers.ValidationError("Use letters and digits only.")
        return value.upper()


class CustomerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = ("id", "name", "vat_number", "email", "phone", "address", "city")


class ProductSerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields = ("id", "name_en", "name_ar", "unit_price", "vat_category", "active")


class LineInputSerializer(serializers.Serializer):
    product = serializers.IntegerField(required=False, allow_null=True)
    description_en = serializers.CharField(max_length=200)
    description_ar = serializers.CharField(
        max_length=200, required=False, allow_blank=True, default=""
    )
    quantity = serializers.DecimalField(max_digits=12, decimal_places=3, min_value=Decimal("0.001"))
    unit_price = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0"))
    discount = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal("0"), default=Decimal("0")
    )
    vat_category = serializers.ChoiceField(
        choices=VatCategory.choices, default=VatCategory.STANDARD
    )


class LineSerializer(serializers.ModelSerializer):
    class Meta:
        model = InvoiceLine
        fields = (
            "id",
            "product",
            "description_en",
            "description_ar",
            "quantity",
            "unit_price",
            "discount",
            "vat_category",
            "vat_rate",
            "net_amount",
            "vat_amount",
        )


class InvoiceListSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.name", default="", read_only=True)

    class Meta:
        model = Invoice
        fields = (
            "id",
            "kind",
            "status",
            "number",
            "customer",
            "customer_name",
            "issued_at",
            "total",
            "vat_total",
            "created_at",
        )


class InvoiceSerializer(serializers.ModelSerializer):
    lines = LineSerializer(many=True, read_only=True)
    customer_detail = CustomerSerializer(source="customer", read_only=True)
    original_number = serializers.CharField(source="original.number", default="", read_only=True)
    credited_total = serializers.SerializerMethodField()

    class Meta:
        model = Invoice
        fields = (
            "id",
            "kind",
            "status",
            "number",
            "customer",
            "customer_detail",
            "original",
            "original_number",
            "reason",
            "notes",
            "issued_at",
            "paid_at",
            "subtotal",
            "discount_total",
            "vat_total",
            "total",
            "credited_total",
            "qr_tlv",
            "hash",
            "previous_hash",
            "lines",
            "created_at",
        )
        read_only_fields = (
            "status",
            "number",
            "original",
            "reason",
            "issued_at",
            "paid_at",
            "subtotal",
            "discount_total",
            "vat_total",
            "total",
            "qr_tlv",
            "hash",
            "previous_hash",
        )

    def get_credited_total(self, obj: Invoice) -> str:
        return str(
            sum((c.total for c in obj.credit_notes.all() if c.status != "draft"), Decimal("0"))
        )

    def validate_kind(self, value):
        if value == Invoice.Kind.CREDIT:
            raise serializers.ValidationError("Create credit notes from the original invoice.")
        return value

    def validate_customer(self, value):
        if value and value.org_id != self.context["org"].id:
            raise serializers.ValidationError("Unknown customer.")
        return value


class InvoiceWriteSerializer(InvoiceSerializer):
    line_items = LineInputSerializer(many=True, write_only=True, required=False)

    class Meta(InvoiceSerializer.Meta):
        fields = (*InvoiceSerializer.Meta.fields, "line_items")


class CreditNoteSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=255)
    line_items = LineInputSerializer(many=True, required=False)
