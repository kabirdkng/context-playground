import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface DataItem {
  id: number;
  name: string;
  description: string;
  createdAt: string;
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private apiUrl = 'http://localhost:3000/api';

  constructor(private http: HttpClient) { }

  // Get all data items
  getDataItems(): Observable<DataItem[]> {
    return this.http.get<DataItem[]>(`${this.apiUrl}/data`);
  }

  // Get data item by id
  getDataItem(id: number): Observable<DataItem> {
    return this.http.get<DataItem>(`${this.apiUrl}/data/${id}`);
  }

  // Create new data item
  createDataItem(data: Omit<DataItem, 'id' | 'createdAt'>): Observable<DataItem> {
    return this.http.post<DataItem>(`${this.apiUrl}/data`, data);
  }

  // Update data item
  updateDataItem(id: number, data: Partial<DataItem>): Observable<DataItem> {
    return this.http.put<DataItem>(`${this.apiUrl}/data/${id}`, data);
  }

  // Delete data item
  deleteDataItem(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/data/${id}`);
  }

  // Get server status
  getStatus(): Observable<{ status: string; timestamp: string }> {
    return this.http.get<{ status: string; timestamp: string }>(`${this.apiUrl}/status`);
  }
}
