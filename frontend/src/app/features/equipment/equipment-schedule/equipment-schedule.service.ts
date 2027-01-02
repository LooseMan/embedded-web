import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";
import { ScheduleEvent } from "./equipment-schedule.models";

@Injectable({ providedIn: "root" })
export class EquipmentScheduleService {
  private readonly apiUrl = "/api/schedules/";

  constructor(private http: HttpClient) {}

  getEvents(equipmentId: string): Observable<ScheduleEvent[]> {
    return this.http.get<ScheduleEvent[]>(this.apiUrl, {
      params: { equipment: equipmentId },
    });
  }
}
