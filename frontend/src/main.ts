import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Routes } from '@angular/router';
import { AppComponent } from './app/app.component';
import { EquipmentListComponent } from './app/equipment-list.component';
import { EquipmentDetailComponent } from './app/equipment-detail.component';
import { EquipmentRegisterComponent } from './app/equipment-register.component';
import { EquipmentScheduleComponent } from './app/equipment-schedule.component';

const routes: Routes = [
  { path: '', component: EquipmentListComponent },
  { path: 'equipment/new', component: EquipmentRegisterComponent },
  { path: 'equipment/:id/schedule', component: EquipmentScheduleComponent },
  { path: 'equipment/:id', component: EquipmentDetailComponent },
  { path: '**', redirectTo: '' }
];
bootstrapApplication(AppComponent, { providers: [provideRouter(routes), provideHttpClient()] }).catch(console.error);
