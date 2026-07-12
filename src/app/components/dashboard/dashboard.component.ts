import { Component, OnInit } from '@angular/core';
import { ApiService, DocumentSummary, StatusResponse } from '../../services/api.service';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit {
  serverStatus: string = 'Loading...';
  statusMessage: string = '';
  status?: StatusResponse;
  documents: DocumentSummary[] = [];

  constructor(private apiService: ApiService) { }

  ngOnInit(): void {
    this.checkServerStatus();
    this.loadDocuments();
  }

  checkServerStatus(): void {
    this.apiService.getStatus().subscribe({
      next: (response) => {
        this.status = response;
        this.serverStatus = response.status;
        this.statusMessage = `${response.message} (${response.timestamp})`;
      },
      error: (error) => {
        this.serverStatus = 'Offline';
        this.statusMessage = 'Unable to connect to server';
        console.error('Server connection error:', error);
      }
    });
  }

  loadDocuments(): void {
    this.apiService.getDocuments().subscribe({
      next: (documents) => {
        this.documents = documents;
      },
      error: (error) => {
        console.error('Document loading error:', error);
      }
    });
  }
}
