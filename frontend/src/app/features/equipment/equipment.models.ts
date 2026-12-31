export type JobStatus = "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED";
export interface Pc {
  id: string;
  name: string;
  group: "A" | "B" | "C";
  ip: string;
  status: "online" | "offline" | "warning";
  version: string;
  expected: string;
  lastSeen: string;
}
export interface Equipment {
  id: string;
  name: string;
  model: string;
  location: string;
  gateway: string;
  status: "healthy" | "warning" | "offline";
  pcs: number;
  lastUpdated: string;
  latestJob?: JobStatus;
}
