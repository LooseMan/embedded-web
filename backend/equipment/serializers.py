from rest_framework import serializers
from .models import CollectionJob, Equipment, PcSnapshot, Schedule
class PcSerializer(serializers.ModelSerializer):
    expected = serializers.CharField(source='expected_version')
    class Meta: model = PcSnapshot; fields = ['id','name','group','ip','status','version','expected','last_seen']
class EquipmentSerializer(serializers.ModelSerializer):
    pcs = PcSerializer(many=True, read_only=True)
    class Meta: model = Equipment; fields = ['id','name','model','location','gateway','last_updated','last_error','pcs']
class JobSerializer(serializers.ModelSerializer):
    class Meta: model = CollectionJob; fields = ['id','equipment','status','error_message','created_at','finished_at']
class ScheduleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Schedule
        fields = ['id','equipment','title','owner','start','end','day','tone']
