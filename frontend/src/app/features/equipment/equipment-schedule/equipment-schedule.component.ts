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
  // styles.css の .day-column / .hour-line は1行48px、合計13行(624px)。
  // イベントの top/height はこの行数を分母にして、グリッドと同じ縮尺で計算する。
  // ここを「表示する時間帯の区間数(12)」で割ると、イベントが実際の終了時刻より下へずれる。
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
    // CSSの1行=1時間を、カラム全体に対するパーセントへ変換する。
    return ((hour - 8) / this.times.length) * 100;
  }
  eventHeight(event: ScheduleEvent) {
    const start = new Date(event.start);
    const end = new Date(event.end);
    // start/endの実時間差を、CSSの1時間=48pxの縮尺に合わせる。
    return (
      ((end.getTime() - start.getTime()) /
        (60 * 60 * 1000) /
        this.times.length) *
      100
    );
  }
  formatHour(value: string | number) {
    if (typeof value === "number") {
      const hour = Math.floor(value).toString().padStart(2, "0");
      return `${hour}:${value % 1 ? "30" : "00"}`;
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return `${String(date.getHours()).padStart(2, "0")}:${String(
      date.getMinutes(),
    ).padStart(2, "0")}`;
  }
}
