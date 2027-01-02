import { Injectable } from "@angular/core";
import { Observable, of } from "rxjs";
import { ScheduleEvent } from "./equipment-schedule.models";

@Injectable({ providedIn: "root" })
export class EquipmentScheduleService {
  getEvents(_equipmentId: string): Observable<ScheduleEvent[]> {
    const events: ScheduleEvent[] = [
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
    return of(events);
  }
}
