import { Component, OnInit } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { Equipment } from "../equipment.models";
import { EquipmentDataService } from "../equipment-data.service";

@Component({
  selector: "app-equipment-list",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: "./equipment-list.component.html",
})
export class EquipmentListComponent implements OnInit {
  items: Equipment[] = [];
  query = "";
  constructor(private data: EquipmentDataService) {}
  ngOnInit() {
    this.data.list().subscribe((x) => (this.items = x));
  }
  get filtered() {
    const q = this.query.toLowerCase();
    return this.items.filter((x) =>
      `${x.name} ${x.model} ${x.gateway}`.toLowerCase().includes(q),
    );
  }
  get healthyCount() {
    return this.items.filter((x) => x.status === "healthy").length;
  }
  get warningCount() {
    return this.items.filter((x) => x.status !== "healthy").length;
  }
}
