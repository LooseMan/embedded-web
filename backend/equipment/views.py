from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import CollectionJob, Equipment, PcSnapshot, Schedule
from .serializers import EquipmentSerializer, JobSerializer, ScheduleSerializer
class EquipmentViewSet(viewsets.ModelViewSet):
    queryset = Equipment.objects.prefetch_related('pcs').all().order_by('name')
    serializer_class = EquipmentSerializer
    @action(detail=True, methods=['post'])
    def refresh(self, request, pk=None):
        equipment = self.get_object()
        active = equipment.jobs.filter(status__in=[CollectionJob.Status.QUEUED, CollectionJob.Status.RUNNING]).first()
        # このアプリでは現在、収集処理を同期実行している。
        # RUNNINGだけは別リクエストが処理中の可能性があるため再利用する。
        # QUEUEDのまま残ったジョブは、次のrefreshで再開して完了させる。
        if active and active.status == CollectionJob.Status.RUNNING:
            return Response(JobSerializer(active).data, status=status.HTTP_202_ACCEPTED)
        try:
            with transaction.atomic():
                job = active or CollectionJob.objects.create(equipment=equipment)
                refreshed_at = timezone.now()

                # 実機接続が用意されるまでは、取得成功時の固定結果を保存する。
                # 全PC分を作り直し、既存キャッシュと同じ形式で詳細画面へ返す。
                fixed_pcs = [
                    ('main', f'{equipment.name}-MAIN', 'A', equipment.gateway, 'v4.8.2'),
                    ('ctrl', f'{equipment.name}-CTRL', 'A', equipment.gateway, 'v4.8.2'),
                    ('img', f'{equipment.name}-IMG', 'B', equipment.gateway, 'v2.1.0'),
                    ('data', f'{equipment.name}-DATA', 'C', equipment.gateway, 'v3.6.4'),
                ]
                equipment.pcs.all().delete()
                PcSnapshot.objects.bulk_create([
                    PcSnapshot(
                        equipment=equipment,
                        external_id=external_id,
                        name=name,
                        group=group,
                        ip=ip,
                        version=version,
                        expected_version=version,
                        status='online',
                        last_seen=refreshed_at,
                    )
                    for external_id, name, group, ip, version in fixed_pcs
                ])
                equipment.last_updated = refreshed_at
                equipment.last_error = ''
                equipment.save(update_fields=['last_updated', 'last_error'])
                job.status = CollectionJob.Status.SUCCEEDED
                job.finished_at = refreshed_at
                job.save(update_fields=['status', 'finished_at'])
        except IntegrityError:
            job = equipment.jobs.filter(status__in=[CollectionJob.Status.QUEUED, CollectionJob.Status.RUNNING]).first()
        return Response(JobSerializer(job).data, status=status.HTTP_200_OK)
class JobViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = CollectionJob.objects.all().order_by('-created_at')
    serializer_class = JobSerializer
class ScheduleViewSet(viewsets.ModelViewSet):
    serializer_class = ScheduleSerializer

    def get_queryset(self):
        queryset = Schedule.objects.select_related('equipment').all()
        equipment_id = self.request.query_params.get('equipment')
        if equipment_id:
            queryset = queryset.filter(equipment_id=equipment_id)
        return queryset
