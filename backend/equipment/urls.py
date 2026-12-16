from rest_framework.routers import DefaultRouter
from .views import EquipmentViewSet, JobViewSet
router = DefaultRouter()
router.register('equipment', EquipmentViewSet, basename='equipment')
router.register('jobs', JobViewSet, basename='jobs')
urlpatterns = router.urls
