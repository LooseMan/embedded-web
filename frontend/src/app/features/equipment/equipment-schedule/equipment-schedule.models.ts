export type ScheduleEventTone = "blue" | "green" | "orange" | "purple";

export interface ScheduleEvent {
  id: number;
  equipment: string;
  title: string;
  owner: string;
  start: string;
  end: string;
  tone: ScheduleEventTone;
}
