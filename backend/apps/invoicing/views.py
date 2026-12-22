import csv
import io
from datetime import date

import segno
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import generics, mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from . import reports, services
from .models import Customer, Invoice, Organization, Product
from .serializers import (
    CreditNoteSerializer,
    CustomerSerializer,
    InvoiceListSerializer,
    InvoiceSerializer,
    InvoiceWriteSerializer,
    OrganizationSerializer,
    ProductSerializer,
)

QR_SCALE = 6
FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def current_org(request) -> Organization:
    org = Organization.objects.filter(owner=request.user).first()
    if org is None:
        raise NotFound("Set up your business profile first.")
    return org


def csv_safe(value) -> str:
    text = str(value)
    return "'" + text if text.startswith(FORMULA_PREFIXES) else text


class OrganizationView(generics.GenericAPIView):
    serializer_class = OrganizationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(self.get_serializer(current_org(request)).data)

    def put(self, request):
        org = Organization.objects.filter(owner=request.user).first()
        serializer = self.get_serializer(org, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(owner=request.user)
        return Response(
            serializer.data, status=status.HTTP_200_OK if org else status.HTTP_201_CREATED
        )


class OrgScopedViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        if self.request.user.is_authenticated:
            ctx["org"] = current_org(self.request)
        return ctx

    def perform_create(self, serializer):
        serializer.save(org=current_org(self.request))


class CustomerViewSet(OrgScopedViewSet):
    serializer_class = CustomerSerializer
    search_fields = ("name", "vat_number", "email", "phone")

    def get_queryset(self):
        return Customer.objects.filter(org=current_org(self.request))

    def perform_destroy(self, instance):
        if Invoice.objects.filter(customer=instance).exists():
            raise ValidationError({"detail": "This customer has invoices and can't be deleted."})
        instance.delete()


class ProductViewSet(OrgScopedViewSet):
    serializer_class = ProductSerializer
    search_fields = ("name_en", "name_ar")
    filterset_fields = ("active", "vat_category")

    def get_queryset(self):
        return Product.objects.filter(org=current_org(self.request))


class InvoiceViewSet(
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    mixins.DestroyModelMixin,
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = [permissions.IsAuthenticated]
    filterset_fields = ("status", "kind", "customer")
    search_fields = ("number", "customer__name")
    ordering_fields = ("issued_at", "created_at", "total")

    def get_queryset(self):
        qs = Invoice.objects.filter(org=current_org(self.request)).select_related(
            "customer", "original"
        )
        if self.action == "list":
            return qs
        return qs.prefetch_related("lines", "credit_notes")

    def get_serializer_class(self):
        if self.action == "list":
            return InvoiceListSerializer
        if self.action in ("create", "update", "partial_update"):
            return InvoiceWriteSerializer
        return InvoiceSerializer

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        if self.request.user.is_authenticated:
            ctx["org"] = current_org(self.request)
        return ctx

    def _respond(self, invoice, code=status.HTTP_200_OK):
        invoice = self.get_queryset().get(pk=invoice.pk)
        return Response(
            InvoiceSerializer(invoice, context=self.get_serializer_context()).data, status=code
        )

    def _validated_lines(self, serializer, org):
        lines = serializer.validated_data.pop("line_items", None)
        if lines is None:
            return None
        for line in lines:
            pid = line.pop("product", None)
            line["product"] = get_object_or_404(Product, pk=pid, org=org) if pid else None
        return lines

    def create(self, request, *args, **kwargs):
        org = current_org(request)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        lines = self._validated_lines(serializer, org) or []
        invoice = serializer.save(org=org)
        services.replace_lines(invoice, lines)
        return self._respond(invoice, status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        invoice = self.get_object()
        if invoice.is_locked:
            raise ValidationError(
                {"detail": "Issued invoices can't be changed. Create a credit note instead."}
            )
        serializer = self.get_serializer(
            invoice, data=request.data, partial=kwargs.get("partial", False)
        )
        serializer.is_valid(raise_exception=True)
        lines = self._validated_lines(serializer, invoice.org)
        serializer.save()
        if lines is not None:
            services.replace_lines(invoice, lines)
        return self._respond(invoice)

    def perform_destroy(self, instance):
        if instance.is_locked:
            raise ValidationError(
                {"detail": "Issued invoices can't be deleted. Create a credit note instead."}
            )
        instance.delete()

    @action(detail=True, methods=["post"])
    def issue(self, request, pk=None):
        return self._respond(services.issue(self.get_object()))

    @action(detail=True, methods=["post"], url_path="mark-paid")
    def mark_paid(self, request, pk=None):
        return self._respond(services.mark_paid(self.get_object()))

    @action(detail=True, methods=["post"], url_path="credit-note")
    def credit_note(self, request, pk=None):
        original = self.get_object()
        body = CreditNoteSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        lines = body.validated_data.get("line_items")
        if lines is not None:
            for line in lines:
                line.pop("product", None)
        note = services.credit_note(original, body.validated_data["reason"], lines)
        return self._respond(note, status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"], url_path="qr")
    def qr(self, request, pk=None):
        invoice = self.get_object()
        if not invoice.qr_tlv:
            raise NotFound("The QR code is created when the invoice is issued.")
        buffer = io.BytesIO()
        segno.make(invoice.qr_tlv, error="m").save(
            buffer, kind="svg", scale=QR_SCALE, border=2, xmldecl=False
        )
        response = HttpResponse(buffer.getvalue(), content_type="image/svg+xml")
        response["Cache-Control"] = "private, max-age=86400"  # issued invoices never change
        return response


def _period(request) -> tuple[date, date]:
    try:
        start = date.fromisoformat(request.query_params["start"])
        end = date.fromisoformat(request.query_params["end"])
    except (KeyError, ValueError) as exc:
        raise ValidationError({"detail": "Pass start and end as YYYY-MM-DD."}) from exc
    if end < start or (end - start).days > 366:
        raise ValidationError({"detail": "The period must be between 1 and 366 days."})
    return start, end


class VatReturnView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(reports.vat_return(current_org(request), *_period(request)))


class VatExportView(APIView):
    """CSV of every issued document in the period, for the accountant."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        org = current_org(request)
        start, end = _period(request)
        lo, hi = reports._bounds(start, end)
        docs = (
            Invoice.objects.filter(org=org, issued_at__gte=lo, issued_at__lt=hi)
            .exclude(status="draft")
            .select_related("customer")
            .order_by("issued_at")
        )
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = f'attachment; filename="vat-{start}-{end}.csv"'
        response.write("\ufeff")  # BOM so Excel shows Arabic correctly
        writer = csv.writer(response)
        writer.writerow(
            ["number", "type", "issued_at", "customer", "customer_vat", "net", "vat", "total"]
        )
        for d in docs:
            sign = -1 if d.kind == Invoice.Kind.CREDIT else 1
            writer.writerow(
                [
                    d.number,
                    d.kind,
                    d.issued_at.isoformat(),
                    csv_safe(d.customer.name if d.customer else ""),
                    d.customer.vat_number if d.customer else "",
                    sign * (d.total - d.vat_total),
                    sign * d.vat_total,
                    sign * d.total,
                ]
            )
        return response


class DashboardView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(reports.dashboard(current_org(request)))


class ChainVerifyView(APIView):
    """Recomputes the hash chain to prove no issued invoice was altered or removed."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        org = current_org(request)
        previous, checked = "", 0
        issued = (
            Invoice.objects.filter(org=org, sequence__isnull=False)
            .order_by("sequence")
            .select_related("org")
            .prefetch_related("lines")
        )
        for inv in issued:
            if inv.previous_hash != previous or services.hash_of(inv) != inv.hash:
                return Response({"valid": False, "checked": checked, "broken_at": inv.number})
            previous, checked = inv.hash, checked + 1
        return Response({"valid": True, "checked": checked, "broken_at": None})
