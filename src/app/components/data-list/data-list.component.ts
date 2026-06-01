import { Component, OnInit } from '@angular/core';
import { ApiService, DataItem } from '../../services/api.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';

@Component({
  selector: 'app-data-list',
  templateUrl: './data-list.component.html',
  styleUrls: ['./data-list.component.scss']
})
export class DataListComponent implements OnInit {
  dataItems: DataItem[] = [];
  isLoading = false;
  showForm = false;
  form!: FormGroup;
  editingId: number | null = null;

  constructor(
    private apiService: ApiService,
    private formBuilder: FormBuilder
  ) {
    this.form = this.formBuilder.group({
      name: ['', [Validators.required, Validators.minLength(3)]],
      description: ['', [Validators.required, Validators.minLength(10)]]
    });
  }

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.isLoading = true;
    this.apiService.getDataItems().subscribe({
      next: (items) => {
        this.dataItems = items;
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading data:', error);
        this.isLoading = false;
      }
    });
  }

  onSubmit(): void {
    if (this.form.invalid) return;

    const data = {
      name: this.form.value.name,
      description: this.form.value.description
    };

    if (this.editingId !== null) {
      this.apiService.updateDataItem(this.editingId, data).subscribe({
        next: () => {
          this.loadData();
          this.resetForm();
        },
        error: (error) => console.error('Error updating data:', error)
      });
    } else {
      this.apiService.createDataItem(data).subscribe({
        next: () => {
          this.loadData();
          this.resetForm();
        },
        error: (error) => console.error('Error creating data:', error)
      });
    }
  }

  editItem(item: DataItem): void {
    this.editingId = item.id;
    this.form.patchValue({
      name: item.name,
      description: item.description
    });
    this.showForm = true;
  }

  deleteItem(id: number): void {
    if (confirm('Are you sure you want to delete this item?')) {
      this.apiService.deleteDataItem(id).subscribe({
        next: () => this.loadData(),
        error: (error) => console.error('Error deleting data:', error)
      });
    }
  }

  resetForm(): void {
    this.form.reset();
    this.editingId = null;
    this.showForm = false;
  }

  toggleForm(): void {
    this.showForm = !this.showForm;
    if (!this.showForm) {
      this.resetForm();
    }
  }
}
