from django.db import IntegrityError, transaction
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import CollectionJob, Equipment
from .serializers import EquipmentSerializer, JobSerializer
class EquipmentViewSet(viewsets.ModelViewSet):
    queryset = Equipment.objects.prefetch_related('pcs').all().order_by('name')
    serializer_class = EquipmentSerializer
    @action(detail=True, methods=['post'])
    def refresh(self, request, pk=None):
        equipment = self.get_object()
        active = equipment.jobs.filter(status__in=[CollectionJob.Status.QUEUED, CollectionJob.Status.RUNNING]).first()
        if active:
            return Response(JobSerializer(active).data, status=status.HTTP_202_ACCEPTED)
        try:
            with transaction.atomic():
                job = CollectionJob.objects.create(equipment=equipment)
        except IntegrityError:
            job = equipment.jobs.filter(status__in=[CollectionJob.Status.QUEUED, CollectionJob.Status.RUNNING]).first()
        # Replace this call with a Celery task in production. The cache remains untouched until all PCs succeed.
        return Response(JobSerializer(job).data, status=status.HTTP_202_ACCEPTED)
class JobViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = CollectionJob.objects.all().order_by('-created_at')
    serializer_class = JobSerializer
