import uuid
from django.db import migrations, models
import django.db.models.deletion

class Migration(migrations.Migration):
    initial = True
    dependencies = []
    operations = [
        migrations.CreateModel(name='Equipment', fields=[('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)), ('name', models.CharField(max_length=120)), ('model', models.CharField(blank=True, max_length=120)), ('location', models.CharField(blank=True, max_length=200)), ('gateway', models.GenericIPAddressField()), ('last_updated', models.DateTimeField(blank=True, null=True)), ('last_error', models.TextField(blank=True)), ('created_at', models.DateTimeField(auto_now_add=True))]),
        migrations.CreateModel(name='CollectionJob', fields=[('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)), ('status', models.CharField(choices=[('QUEUED','QUEUED'),('RUNNING','RUNNING'),('SUCCEEDED','SUCCEEDED'),('FAILED','FAILED')], default='QUEUED', max_length=20)), ('error_message', models.TextField(blank=True)), ('created_at', models.DateTimeField(auto_now_add=True)), ('finished_at', models.DateTimeField(blank=True, null=True)), ('equipment', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='jobs', to='equipment.equipment'))]),
        migrations.CreateModel(name='PcSnapshot', fields=[('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')), ('external_id', models.CharField(max_length=120)), ('name', models.CharField(max_length=120)), ('group', models.CharField(choices=[('A','A'),('B','B'),('C','C')], max_length=1)), ('ip', models.GenericIPAddressField()), ('version', models.CharField(max_length=80)), ('expected_version', models.CharField(blank=True, max_length=80)), ('status', models.CharField(default='online', max_length=20)), ('last_seen', models.DateTimeField(blank=True, null=True)), ('equipment', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='pcs', to='equipment.equipment'))]),
        migrations.AddConstraint(model_name='collectionjob', constraint=models.UniqueConstraint(condition=models.Q(('status__in', ['QUEUED', 'RUNNING'])), fields=('equipment',), name='one_active_job_per_equipment')),
    ]
