import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit {
  serverStatus: string = 'Loading...';
  statusMessage: string = '';

  constructor(private apiService: ApiService) { }

  ngOnInit(): void {
    this.checkServerStatus();
  }

  checkServerStatus(): void {
    this.apiService.getStatus().subscribe({
      next: (response) => {
        this.serverStatus = response.status;
        this.statusMessage = `Server is running (${response.timestamp})`;
      },
      error: (error) => {
        this.serverStatus = 'Offline';
        this.statusMessage = 'Unable to connect to server';
        console.error('Server connection error:', error);
      }
    });
  }
}
