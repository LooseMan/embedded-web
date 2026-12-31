import { Component, OnInit } from "@angular/core";
import { CommonModule } from "@angular/common";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { EquipmentDataService } from "../equipment-data.service";
import { Equipment, Pc } from "../equipment.models";

@Component({
  selector: "app-equipment-detail",
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: "./equipment-detail.component.html",
})
export class EquipmentDetailComponent implements OnInit {
  equipment?: Equipment;
  pcs: Pc[] = [];
  groups: ("A" | "B" | "C")[] = ["A", "B", "C"];
  loading = false;
  error = "";
  constructor(
    private route: ActivatedRoute,
    private data: EquipmentDataService,
  ) {}
  ngOnInit() {
    const id = this.route.snapshot.paramMap.get("id") ?? "";
    this.loadData(id);
  }
  grouped(group: "A" | "B" | "C") {
    return this.pcs.filter((x) => x.group === group);
  }
  hasMismatch(group: "A" | "B" | "C") {
    return this.grouped(group).some((x) => x.version !== x.expected);
  }
  refresh() {
    if (!this.equipment || this.loading) return;
    this.loading = true;
    this.error = "";
    this.data.refresh(this.equipment.id).subscribe({
      next: (status) => {
        if (status === "FAILED")
          this.error =
            "情報の取得に失敗しました。前回のキャッシュを表示しています。";
        this.loadData(this.equipment!.id);
      },
      error: () => {
        this.error =
          "情報の取得に失敗しました。前回のキャッシュを表示しています。";
        this.loading = false;
      },
      complete: () => {
        this.loading = false;
      },
    });
  }
  private loadData(id: string) {
    this.data.get(id).subscribe({
      next: (x) => (this.equipment = x),
      error: () => (this.error = "装置情報を取得できませんでした。"),
    });
    this.data.pcs(id).subscribe({
      next: (x) => (this.pcs = x),
      error: () => (this.error = "PC情報を取得できませんでした。"),
    });
  }
}
