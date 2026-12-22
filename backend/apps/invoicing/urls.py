from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.include_format_suffixes = False
router.register("customers", views.CustomerViewSet, basename="customer")
router.register("products", views.ProductViewSet, basename="product")
router.register("invoices", views.InvoiceViewSet, basename="invoice")

urlpatterns = [
    path("org/", views.OrganizationView.as_view(), name="org"),
    path("reports/vat-return/", views.VatReturnView.as_view(), name="vat-return"),
    path("reports/vat-export.csv", views.VatExportView.as_view(), name="vat-export"),
    path("reports/dashboard/", views.DashboardView.as_view(), name="dashboard"),
    path("reports/chain/", views.ChainVerifyView.as_view(), name="chain"),
    *router.urls,
]
