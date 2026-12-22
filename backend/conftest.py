from decimal import Decimal

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from apps.invoicing.models import Customer, Organization, Product

PASSWORD = "Str0ng-pass!"


@pytest.fixture(autouse=True)
def _clear_cache():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def user(django_user_model):
    return django_user_model.objects.create_user(
        email="owner@example.com", password=PASSWORD, full_name="Owner"
    )


@pytest.fixture
def org(user):
    return Organization.objects.create(
        owner=user, name_en="Sahab Tech", name_ar="سحاب للتقنية", vat_number="399999999900003"
    )


@pytest.fixture
def client_(api, user, org):
    api.force_authenticate(user)
    return api


@pytest.fixture
def b2b_customer(org):
    return Customer.objects.create(org=org, name="Al Noor Trading", vat_number="310122393500003")


@pytest.fixture
def product(org):
    return Product.objects.create(
        org=org, name_en="Hosting", name_ar="استضافة", unit_price=Decimal("100.00")
    )
