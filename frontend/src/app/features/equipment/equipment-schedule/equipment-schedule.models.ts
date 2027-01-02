export type ScheduleEventTone = "blue" | "green" | "orange" | "purple";

export interface ScheduleEvent {
  id: number;
  equipment: string;
  title: string;
  owner: string;
  start: number;
  end: number;
  day: number;
  tone: ScheduleEventTone;
}
