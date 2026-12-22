"""Concurrent issuing must never duplicate or skip a number. Needs Postgres (row locks)."""

import os
import threading
from decimal import Decimal

import pytest
from django.db import connection

from apps.invoicing import services
from apps.invoicing.models import Invoice

pytestmark = [
    pytest.mark.django_db(transaction=True),
    pytest.mark.skipif(
        not os.environ.get("DATABASE_URL", "").startswith("postgres"), reason="needs Postgres"
    ),
]
WORKERS = 8


def test_parallel_issue_is_gap_free(org):
    drafts = []
    for _ in range(WORKERS):
        inv = Invoice.objects.create(org=org)
        services.replace_lines(
            inv, [{"description_en": "X", "quantity": Decimal("1"), "unit_price": Decimal("10")}]
        )
        drafts.append(inv)
    barrier = threading.Barrier(WORKERS)

    def worker(inv):
        barrier.wait()
        try:
            services.issue(inv)
        finally:
            connection.close()

    threads = [threading.Thread(target=worker, args=(d,)) for d in drafts]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    numbers = sorted(
        int(n.rsplit("-", 1)[1]) for n in Invoice.objects.values_list("number", flat=True)
    )
    assert numbers == list(range(1, WORKERS + 1))
    chain = list(Invoice.objects.order_by("sequence"))
    assert all(b.previous_hash == a.hash for a, b in zip(chain, chain[1:], strict=False))
