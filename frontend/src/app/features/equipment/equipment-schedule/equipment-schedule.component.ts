import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EquipmentDataService } from '../equipment-data.service';
import { Equipment } from '../equipment.models';

interface ScheduleEvent { title: string; owner: string; start: number; end: number; day: number; tone: 'blue' | 'green' | 'orange' | 'purple'; }

@Component({ selector: 'app-equipment-schedule', standalone: true, imports: [CommonModule, RouterLink], template: `
  <a class="back-link" [routerLink]="['/equipment', equipment?.id]">‹ {{equipment?.name || '装置'}}の詳細に戻る</a>
  <div class="page-head schedule-head"><div><div class="eyebrow">EQUIPMENT SCHEDULE</div><h1>利用予定</h1><p class="sub">{{equipment?.name}} の利用予定をチームで確認・管理できます。</p></div><a class="secondary-btn" [routerLink]="['/equipment', equipment?.id]">装置詳細を見る</a></div>
  <div class="schedule-toolbar"><div class="week-nav"><button class="icon-btn" (click)="moveWeek(-1)" aria-label="前の週">‹</button><button class="today-btn" (click)="goToday()">今日</button><button class="icon-btn" (click)="moveWeek(1)" aria-label="次の週">›</button><strong>{{weekLabel}}</strong></div><div class="schedule-legend"><span class="legend-dot blue-dot"></span>実験 <span class="legend-dot green-dot"></span>メンテナンス <span class="legend-dot orange-dot"></span>検証</div><button class="primary-btn add-btn" (click)="showNotice = true">＋ 利用予定を追加</button></div>
  <div class="schedule-notice" *ngIf="showNotice"><span>✓</span> 追加フォームはバックエンド連携時に利用できるようになります。現在は表示確認用のダミー画面です。<button (click)="showNotice = false">×</button></div>
  <section class="calendar-card"><div class="calendar-header"><div class="timezone">JST<br><span>時間</span></div><div class="day-head" *ngFor="let day of days" [class.today-column]="day.isToday"><span>{{day.weekday}}</span><b [class.today-number]="day.isToday">{{day.date}}</b><small *ngIf="day.isToday">TODAY</small></div></div><div class="calendar-body"><div class="time-column"><span *ngFor="let time of times">{{time}}</span></div><div class="day-column" *ngFor="let day of days" [class.today-column]="day.isToday"><div class="hour-line" *ngFor="let time of times"></div><div class="schedule-event" *ngFor="let event of eventsFor(day.index)" [class]="'event-'+event.tone" [style.top.%]="eventTop(event)" [style.height.%]="eventHeight(event)"><b>{{event.title}}</b><span>{{formatHour(event.start)}} – {{formatHour(event.end)}}</span><small>{{event.owner}}</small></div></div></div></section>
  <div class="schedule-foot"><span class="mini-calendar-icon">▦</span><div><b>装置の空き状況を確認しながら予定を調整できます</b><p>予定をクリックすると詳細を確認できます。※現在はサンプルデータを表示しています。</p></div></div>
  `})
export class EquipmentScheduleComponent implements OnInit {
  equipment?: Equipment; showNotice = false; weekOffset = 0;
  readonly times = Array.from({ length: 13 }, (_, i) => `${String(i + 8).padStart(2, '0')}:00`);
  readonly events: ScheduleEvent[] = [
    { title: '試験運転 / Sample A', owner: '田中 太郎', start: 9, end: 11.5, day: 0, tone: 'blue' },
    { title: '定期メンテナンス', owner: '設備チーム', start: 13, end: 14.5, day: 1, tone: 'green' },
    { title: 'データ検証', owner: '佐藤 花子', start: 10, end: 12, day: 2, tone: 'orange' },
    { title: '試験運転 / Sample B', owner: '鈴木 一郎', start: 14, end: 17, day: 3, tone: 'purple' },
    { title: '結果レビュー', owner: '田中 太郎', start: 9, end: 10.5, day: 4, tone: 'blue' },
    { title: '定期メンテナンス', owner: '設備チーム', start: 11, end: 12.5, day: 4, tone: 'green' }
  ];
  constructor(private route: ActivatedRoute, private data: EquipmentDataService) {}
  ngOnInit() { const id = this.route.snapshot.paramMap.get('id') ?? ''; this.data.get(id).subscribe(x => this.equipment = x); }
  get baseDate() { const date = new Date(); date.setHours(0, 0, 0, 0); const day = date.getDay(); date.setDate(date.getDate() - (day === 0 ? 6 : day - 1) + this.weekOffset * 7); return date; }
  get days() { return Array.from({ length: 7 }, (_, index) => { const date = new Date(this.baseDate); date.setDate(date.getDate() + index); return { index, date: date.getDate(), weekday: ['月', '火', '水', '木', '金', '土', '日'][index], isToday: this.weekOffset === 0 && index === ((new Date().getDay() + 6) % 7) }; }); }
  get weekLabel() { const start = this.baseDate; const end = new Date(start); end.setDate(end.getDate() + 6); return `${start.getFullYear()}年${start.getMonth() + 1}月${start.getDate()}日 – ${end.getMonth() + 1}月${end.getDate()}日`; }
  eventsFor(day: number) { return this.events.filter(event => event.day === day); }
  moveWeek(amount: number) { this.weekOffset += amount; }
  goToday() { this.weekOffset = 0; }
  eventTop(event: ScheduleEvent) { return ((event.start - 8) / 12) * 100; }
  eventHeight(event: ScheduleEvent) { return ((event.end - event.start) / 12) * 100; }
  formatHour(hour: number) { const h = Math.floor(hour).toString().padStart(2, '0'); return `${h}:${hour % 1 ? '30' : '00'}`; }
}
