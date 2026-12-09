from django.db.models import Q
from rest_framework import generics
from rest_framework.permissions import IsAuthenticated
from .models import Asset
from .serializers import AssetSerializer


class AssetListCreateView(generics.ListCreateAPIView):
    serializer_class = AssetSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = Asset.objects.filter(owner=self.request.user)
        search = (self.request.query_params.get("search") or "").strip()
        status_param = (self.request.query_params.get("status") or "").strip()

        if search:
            qs = qs.filter(
                Q(name__icontains=search)
                | Q(asset_code__icontains=search)
                | Q(category__icontains=search)
            )
        if status_param:
            qs = qs.filter(status__iexact=status_param)
        return qs

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class AssetDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = AssetSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Asset.objects.filter(owner=self.request.user)
