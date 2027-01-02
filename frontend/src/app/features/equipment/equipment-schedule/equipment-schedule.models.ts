export type ScheduleEventTone = "blue" | "green" | "orange" | "purple";

export interface ScheduleEvent {
  title: string;
  owner: string;
  start: number;
  end: number;
  day: number;
  tone: ScheduleEventTone;
}
