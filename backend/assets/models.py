from django.conf import settings
from django.db import models
from django.utils import timezone


class Asset(models.Model):
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="assets",
    )
    asset_code = models.CharField(max_length=64, blank=True, default="")
    name = models.CharField(max_length=255)
    category = models.CharField(max_length=100, blank=True, default="Thiết bị")
    status = models.CharField(max_length=50, blank=True, default="ACTIVE")
    quantity = models.PositiveIntegerField(default=1)
    purchase_date = models.DateField(default=timezone.now)
    purchase_price = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    current_value = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    useful_life_years = models.PositiveIntegerField(default=5)
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.asset_code or self.name} ({self.owner})"
