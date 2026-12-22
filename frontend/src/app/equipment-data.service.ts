import { Injectable } from '@angular/core';
import { Observable, of, delay, tap } from 'rxjs';
import { Equipment, JobStatus, Pc } from './models';

@Injectable({ providedIn: 'root' })
export class EquipmentDataService {
  private equipment: Equipment[] = [
    { id: 'eq-001', name: 'EX-1001', model: 'EX-9000', location: '第1製造棟 / 2F', gateway: '192.168.10.10', status: 'healthy', pcs: 7, lastUpdated: '2026/12/16 09:42', latestJob: 'SUCCEEDED' },
    { id: 'eq-002', name: 'EX-1002', model: 'EX-9000', location: '第1製造棟 / 2F', gateway: '192.168.10.20', status: 'warning', pcs: 6, lastUpdated: '2026/12/16 08:18', latestJob: 'SUCCEEDED' },
    { id: 'eq-003', name: 'EX-1003', model: 'EX-8500', location: '第2製造棟 / 1F', gateway: '192.168.20.10', status: 'offline', pcs: 5, lastUpdated: '2026/12/15 17:05', latestJob: 'FAILED' },
    { id: 'eq-004', name: 'EX-1004', model: 'EX-8500', location: '第2製造棟 / 1F', gateway: '192.168.20.20', status: 'healthy', pcs: 5, lastUpdated: '2026/12/15 15:31', latestJob: 'SUCCEEDED' }
  ];
  private pcData: Record<string, Pc[]> = {
    'eq-001': [
      { id: 'a-01', name: 'EX1001-MAIN', group: 'A', ip: '192.168.10.10', status: 'online', version: 'v4.8.2', expected: 'v4.8.2', lastSeen: '09:42' }, { id: 'a-02', name: 'EX1001-CTRL', group: 'A', ip: '192.168.10.11', status: 'online', version: 'v4.8.2', expected: 'v4.8.2', lastSeen: '09:42' }, { id: 'b-01', name: 'EX1001-IMG', group: 'B', ip: '192.168.10.12', status: 'online', version: 'v2.1.0', expected: 'v2.1.0', lastSeen: '09:41' }, { id: 'b-02', name: 'EX1001-IMG-2', group: 'B', ip: '192.168.10.13', status: 'online', version: 'v2.1.0', expected: 'v2.1.0', lastSeen: '09:41' }, { id: 'c-01', name: 'EX1001-DATA', group: 'C', ip: '192.168.10.14', status: 'online', version: 'v3.6.4', expected: 'v3.6.4', lastSeen: '09:42' }, { id: 'c-02', name: 'EX1001-DATA-2', group: 'C', ip: '192.168.10.15', status: 'online', version: 'v3.6.4', expected: 'v3.6.4', lastSeen: '09:42' }, { id: 'c-03', name: 'EX1001-DATA-3', group: 'C', ip: '192.168.10.16', status: 'online', version: 'v3.6.4', expected: 'v3.6.4', lastSeen: '09:42' }
    ],
    'eq-002': [{ id: 'a-01', name: 'EX1002-MAIN', group: 'A', ip: '192.168.10.20', status: 'online', version: 'v4.8.2', expected: 'v4.8.2', lastSeen: '08:18' }, { id: 'a-02', name: 'EX1002-CTRL', group: 'A', ip: '192.168.10.21', status: 'warning', version: 'v4.7.9', expected: 'v4.8.2', lastSeen: '08:18' }, { id: 'b-01', name: 'EX1002-IMG', group: 'B', ip: '192.168.10.22', status: 'online', version: 'v2.1.0', expected: 'v2.1.0', lastSeen: '08:18' }]
  };
  list(): Observable<Equipment[]> { return of(this.equipment); }
  get(id: string): Observable<Equipment | undefined> { return of(this.equipment.find(e => e.id === id)); }
  pcs(id: string): Observable<Pc[]> { return of(this.pcData[id] ?? []); }
  register(input: { name: string; gateway: string; model: string; location: string }): Observable<Equipment> { const item: Equipment = { id: `eq-${String(this.equipment.length + 1).padStart(3, '0')}`, ...input, status: 'offline', pcs: 0, lastUpdated: '未取得', latestJob: 'QUEUED' }; this.equipment = [item, ...this.equipment]; return of(item).pipe(delay(300)); }
  refresh(id: string): Observable<JobStatus> {
    const e = this.equipment.find(x => x.id === id);
    if (!e) return of<JobStatus>('FAILED');

    e.latestJob = 'RUNNING';
    return of<JobStatus>('SUCCEEDED').pipe(
      delay(1500),
      tap(status => {
        const refreshedAt = '2026/12/23 10:00';
        e.latestJob = status;
        e.lastUpdated = refreshedAt;
        e.status = 'healthy';

        // 実機取得の代わりに、取得成功時の固定結果をキャッシュへ反映する。
        const refreshedPcs = this.pcData[id] ?? this.createFixedPcs(e);
        this.pcData[id] = refreshedPcs;
        e.pcs = refreshedPcs.length;
        refreshedPcs.forEach(pc => {
          pc.status = 'online';
          pc.lastSeen = '10:00';
        });
      })
    );
  }

  private createFixedPcs(equipment: Equipment): Pc[] {
    return [
      { id: `${equipment.id}-a-01`, name: `${equipment.name}-MAIN`, group: 'A', ip: equipment.gateway, status: 'online', version: 'v4.8.2', expected: 'v4.8.2', lastSeen: '10:00' },
      { id: `${equipment.id}-a-02`, name: `${equipment.name}-CTRL`, group: 'A', ip: equipment.gateway, status: 'online', version: 'v4.8.2', expected: 'v4.8.2', lastSeen: '10:00' },
      { id: `${equipment.id}-b-01`, name: `${equipment.name}-IMG`, group: 'B', ip: equipment.gateway, status: 'online', version: 'v2.1.0', expected: 'v2.1.0', lastSeen: '10:00' },
      { id: `${equipment.id}-c-01`, name: `${equipment.name}-DATA`, group: 'C', ip: equipment.gateway, status: 'online', version: 'v3.6.4', expected: 'v3.6.4', lastSeen: '10:00' },
      { id: `${equipment.id}-c-02`, name: `${equipment.name}-DATA-2`, group: 'C', ip: equipment.gateway, status: 'online', version: 'v3.6.4', expected: 'v3.6.4', lastSeen: '10:00' },
    ];
  }
}
