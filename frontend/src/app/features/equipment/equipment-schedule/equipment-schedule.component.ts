import { Component, OnInit } from "@angular/core";
import { CommonModule } from "@angular/common";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { EquipmentDataService } from "../equipment-data.service";
import { Equipment } from "../equipment.models";
import { EquipmentScheduleService } from "./equipment-schedule.service";
import { ScheduleEvent } from "./equipment-schedule.models";

@Component({
  selector: "app-equipment-schedule",
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: "./equipment-schedule.component.html",
})
export class EquipmentScheduleComponent implements OnInit {
  equipment?: Equipment;
  events: ScheduleEvent[] = [];
  showNotice = false;
  weekOffset = 0;
  readonly times = Array.from(
    { length: 13 },
    (_, i) => `${String(i + 8).padStart(2, "0")}:00`,
  );
  constructor(
    private route: ActivatedRoute,
    private data: EquipmentDataService,
    private schedule: EquipmentScheduleService,
  ) {}
  ngOnInit() {
    const id = this.route.snapshot.paramMap.get("id") ?? "";
    this.data.get(id).subscribe((x) => (this.equipment = x));
    this.loadEvents(id);
  }
  private loadEvents(equipmentId: string) {
    this.schedule.getEvents(equipmentId).subscribe((events) => {
      this.events = events;
    });
  }
  get baseDate() {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    const day = date.getDay();
    date.setDate(
      date.getDate() - (day === 0 ? 6 : day - 1) + this.weekOffset * 7,
    );
    return date;
  }
  get days() {
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(this.baseDate);
      date.setDate(date.getDate() + index);
      return {
        index,
        date: date.getDate(),
        value: date,
        weekday: ["月", "火", "水", "木", "金", "土", "日"][index],
        isToday:
          this.weekOffset === 0 && index === (new Date().getDay() + 6) % 7,
      };
    });
  }
  get weekLabel() {
    const start = this.baseDate;
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return `${start.getFullYear()}年${start.getMonth() + 1}月${start.getDate()}日 – ${end.getMonth() + 1}月${end.getDate()}日`;
  }
  eventsFor(day: Date) {
    return this.events.filter((event) => {
      const start = new Date(event.start);
      return (
        start.getFullYear() === day.getFullYear() &&
        start.getMonth() === day.getMonth() &&
        start.getDate() === day.getDate()
      );
    });
  }
  moveWeek(amount: number) {
    this.weekOffset += amount;
  }
  goToday() {
    this.weekOffset = 0;
  }
  eventTop(event: ScheduleEvent) {
    const start = new Date(event.start);
    const hour = start.getHours() + start.getMinutes() / 60;
    return ((hour - 8) / 12) * 100;
  }
  eventHeight(event: ScheduleEvent) {
    const start = new Date(event.start);
    const end = new Date(event.end);
    return ((end.getTime() - start.getTime()) / (12 * 60 * 60 * 1000)) * 100;
  }
  formatHour(hour: number) {
    const h = Math.floor(hour).toString().padStart(2, "0");
    return `${h}:${hour % 1 ? "30" : "00"}`;
  }
}
