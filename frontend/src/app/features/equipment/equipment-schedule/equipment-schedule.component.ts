import { Component, OnInit } from "@angular/core";
import { CommonModule } from "@angular/common";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { EquipmentDataService } from "../equipment-data.service";
import { Equipment } from "../equipment.models";

interface ScheduleEvent {
  title: string;
  owner: string;
  start: number;
  end: number;
  day: number;
  tone: "blue" | "green" | "orange" | "purple";
}

@Component({
  selector: "app-equipment-schedule",
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: "./equipment-schedule.component.html",
})
export class EquipmentScheduleComponent implements OnInit {
  equipment?: Equipment;
  showNotice = false;
  weekOffset = 0;
  readonly times = Array.from(
    { length: 13 },
    (_, i) => `${String(i + 8).padStart(2, "0")}:00`,
  );
  readonly events: ScheduleEvent[] = [
    {
      title: "試験運転 / Sample A",
      owner: "田中 太郎",
      start: 9,
      end: 11.5,
      day: 0,
      tone: "blue",
    },
    {
      title: "定期メンテナンス",
      owner: "設備チーム",
      start: 13,
      end: 14.5,
      day: 1,
      tone: "green",
    },
    {
      title: "データ検証",
      owner: "佐藤 花子",
      start: 10,
      end: 12,
      day: 2,
      tone: "orange",
    },
    {
      title: "試験運転 / Sample B",
      owner: "鈴木 一郎",
      start: 14,
      end: 17,
      day: 3,
      tone: "purple",
    },
    {
      title: "結果レビュー",
      owner: "田中 太郎",
      start: 9,
      end: 10.5,
      day: 4,
      tone: "blue",
    },
    {
      title: "定期メンテナンス",
      owner: "設備チーム",
      start: 11,
      end: 12.5,
      day: 4,
      tone: "green",
    },
  ];
  constructor(
    private route: ActivatedRoute,
    private data: EquipmentDataService,
  ) {}
  ngOnInit() {
    const id = this.route.snapshot.paramMap.get("id") ?? "";
    if (
      id === "preview" ||
      this.route.snapshot.url.some((segment) => segment.path === "preview")
    ) {
      this.equipment = {
        id: "preview",
        name: "恒温恒湿槽 A-01",
        model: "TH-900",
        location: "第1実験室",
        gateway: "192.168.30.10",
        status: "healthy",
        pcs: 3,
        lastUpdated: "2026/12/31 09:42",
      };
      return;
    }
    this.data.get(id).subscribe((x) => (this.equipment = x));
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
  eventsFor(day: number) {
    return this.events.filter((event) => event.day === day);
  }
  moveWeek(amount: number) {
    this.weekOffset += amount;
  }
  goToday() {
    this.weekOffset = 0;
  }
  eventTop(event: ScheduleEvent) {
    return ((event.start - 8) / 12) * 100;
  }
  eventHeight(event: ScheduleEvent) {
    return ((event.end - event.start) / 12) * 100;
  }
  formatHour(hour: number) {
    const h = Math.floor(hour).toString().padStart(2, "0");
    return `${h}:${hour % 1 ? "30" : "00"}`;
  }
}
