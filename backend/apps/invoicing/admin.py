from django.contrib import admin

from .models import Customer, Invoice, InvoiceLine, Organization, Product


class LineInline(admin.TabularInline):
    model = InvoiceLine
    extra = 0


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ("number", "kind", "status", "customer", "total", "issued_at")
    list_filter = ("status", "kind")
    search_fields = ("number", "customer__name")
    inlines = [LineInline]

    def has_change_permission(self, request, obj=None):
        return obj is None or not obj.is_locked  # issued invoices are read-only, even here


admin.site.register(Organization)
admin.site.register(Customer)
admin.site.register(Product)
