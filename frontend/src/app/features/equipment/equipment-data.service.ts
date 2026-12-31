import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable, map, of, switchMap, takeWhile, timer } from "rxjs";
import { Equipment, JobStatus, Pc } from "./equipment.models";

interface ApiPc {
  id: number;
  name: string;
  group: "A" | "B" | "C";
  ip: string;
  status: string;
  version: string;
  expected: string;
  last_seen: string | null;
}
interface ApiEquipment {
  id: string;
  name: string;
  model: string;
  location: string;
  gateway: string;
  last_updated: string | null;
  last_error: string;
  pcs: ApiPc[];
}
interface ApiJob {
  id: string;
  equipment: string;
  status: JobStatus;
  error_message: string;
  created_at: string;
  finished_at: string | null;
}

@Injectable({ providedIn: "root" })
export class EquipmentDataService {
  private readonly apiUrl = "/api";

  constructor(private http: HttpClient) {}

  list(): Observable<Equipment[]> {
    return this.http
      .get<ApiEquipment[]>(`${this.apiUrl}/equipment/`)
      .pipe(map((items) => items.map((item) => this.toEquipment(item))));
  }

  get(id: string): Observable<Equipment | undefined> {
    return this.http
      .get<ApiEquipment>(`${this.apiUrl}/equipment/${id}/`)
      .pipe(map((item) => this.toEquipment(item)));
  }

  pcs(id: string): Observable<Pc[]> {
    return this.http
      .get<ApiEquipment>(`${this.apiUrl}/equipment/${id}/`)
      .pipe(map((item) => item.pcs.map((pc) => this.toPc(pc))));
  }

  register(input: {
    name: string;
    gateway: string;
    model: string;
    location: string;
  }): Observable<Equipment> {
    return this.http
      .post<ApiEquipment>(`${this.apiUrl}/equipment/`, input)
      .pipe(map((item) => this.toEquipment(item)));
  }

  refresh(id: string): Observable<JobStatus> {
    return this.http
      .post<ApiJob>(`${this.apiUrl}/equipment/${id}/refresh/`, {})
      .pipe(switchMap((job) => this.waitForJob(job)));
  }

  private waitForJob(job: ApiJob): Observable<JobStatus> {
    if (job.status === "SUCCEEDED" || job.status === "FAILED")
      return of(job.status);
    return timer(0, 500).pipe(
      switchMap(() => this.http.get<ApiJob>(`${this.apiUrl}/jobs/${job.id}/`)),
      takeWhile(
        (current) =>
          current.status === "QUEUED" || current.status === "RUNNING",
        true,
      ),
      map((current) => current.status),
    );
  }

  private toEquipment(item: ApiEquipment): Equipment {
    const pcs = item.pcs ?? [];
    const hasMismatch = pcs.some((pc) => pc.version !== pc.expected);
    const status: Equipment["status"] = !item.last_updated
      ? "offline"
      : hasMismatch
        ? "warning"
        : "healthy";
    return {
      id: item.id,
      name: item.name,
      model: item.model,
      location: item.location,
      gateway: item.gateway,
      status,
      pcs: pcs.length,
      lastUpdated: this.formatDate(item.last_updated),
    };
  }

  private toPc(item: ApiPc): Pc {
    const status: Pc["status"] =
      item.status === "online" || item.status === "warning"
        ? item.status
        : "offline";
    return {
      id: String(item.id),
      name: item.name,
      group: item.group,
      ip: item.ip,
      status,
      version: item.version,
      expected: item.expected,
      lastSeen: this.formatTime(item.last_seen),
    };
  }

  private formatDate(value: string | null): string {
    if (!value) return "未取得";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat("ja-JP", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
      .format(date)
      .replace(/-/g, "/");
  }

  private formatTime(value: string | null): string {
    if (!value) return "未取得";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat("ja-JP", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date);
  }
}
