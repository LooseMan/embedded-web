import { Routes } from "@angular/router";
import { EquipmentRegisterComponent } from "./features/equipment/equipment-register/equipment-register.component";
import { EquipmentDetailComponent } from "./features/equipment/equipment-detail/equipment-detail.component";
import { EquipmentListComponent } from "./features/equipment/equipment-list/equipment-list.component";
import { EquipmentScheduleComponent } from "./features/equipment/equipment-schedule/equipment-schedule.component";

export const appRoutes: Routes = [
  { path: "", component: EquipmentListComponent },
  { path: "equipment/new", component: EquipmentRegisterComponent },
  { path: "preview/schedule", component: EquipmentScheduleComponent },
  { path: "equipment/:id/schedule", component: EquipmentScheduleComponent },
  { path: "equipment/:id", component: EquipmentDetailComponent },
  { path: "**", redirectTo: "" },
];
