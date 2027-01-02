from rest_framework.routers import DefaultRouter
from .views import EquipmentViewSet, JobViewSet, ScheduleViewSet
router = DefaultRouter()
router.register('equipment', EquipmentViewSet, basename='equipment')
router.register('jobs', JobViewSet, basename='jobs')
router.register('schedules', ScheduleViewSet, basename='schedules')
urlpatterns = router.urls
