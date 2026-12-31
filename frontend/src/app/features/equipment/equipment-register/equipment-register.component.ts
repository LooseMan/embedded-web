import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { EquipmentDataService } from "../equipment-data.service";

@Component({
  selector: "app-equipment-register",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: "./equipment-register.component.html",
})
export class EquipmentRegisterComponent {
  form = { gateway: "", name: "", model: "", location: "" };
  constructor(
    private data: EquipmentDataService,
    private router: Router,
  ) {}
  submit() {
    this.data
      .register(this.form)
      .subscribe((x) => this.router.navigate(["/equipment", x.id]));
  }
}
