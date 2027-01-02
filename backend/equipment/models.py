import uuid
from django.db import models
class Equipment(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=120)
    model = models.CharField(max_length=120, blank=True)
    location = models.CharField(max_length=200, blank=True)
    gateway = models.GenericIPAddressField()
    last_updated = models.DateTimeField(null=True, blank=True)
    last_error = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
class PcSnapshot(models.Model):
    equipment = models.ForeignKey(Equipment, related_name='pcs', on_delete=models.CASCADE)
    external_id = models.CharField(max_length=120)
    name = models.CharField(max_length=120)
    group = models.CharField(max_length=1, choices=[('A','A'),('B','B'),('C','C')])
    ip = models.GenericIPAddressField()
    version = models.CharField(max_length=80)
    expected_version = models.CharField(max_length=80, blank=True)
    status = models.CharField(max_length=20, default='online')
    last_seen = models.DateTimeField(null=True, blank=True)
class CollectionJob(models.Model):
    class Status(models.TextChoices):
        QUEUED='QUEUED'; RUNNING='RUNNING'; SUCCEEDED='SUCCEEDED'; FAILED='FAILED'
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    equipment = models.ForeignKey(Equipment, related_name='jobs', on_delete=models.CASCADE)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.QUEUED)
    error_message = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    class Meta:
        constraints = [models.UniqueConstraint(fields=['equipment'], condition=models.Q(status__in=['QUEUED','RUNNING']), name='one_active_job_per_equipment')]

class Schedule(models.Model):
    class Tone(models.TextChoices):
        BLUE = 'blue', 'Blue'
        GREEN = 'green', 'Green'
        ORANGE = 'orange', 'Orange'
        PURPLE = 'purple', 'Purple'

    equipment = models.ForeignKey(Equipment, related_name='schedules', on_delete=models.CASCADE)
    title = models.CharField(max_length=200)
    owner = models.CharField(max_length=120)
    start = models.FloatField()
    end = models.FloatField()
    day = models.PositiveSmallIntegerField()
    tone = models.CharField(max_length=10, choices=Tone.choices, default=Tone.BLUE)

    class Meta:
        ordering = ['day', 'start', 'id']
