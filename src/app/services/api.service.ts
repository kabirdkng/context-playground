import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface DataItem {
  id: number;
  name: string;
  description: string;
  createdAt: string;
}

export interface StatusResponse {
  status: string;
  timestamp: string;
  message: string;
  providers: {
    embeddings: string;
    answers: string;
    ollamaBaseUrl: string;
  };
  counts: {
    documentCount: number;
    indexedCount: number;
    runCount: number;
  };
}

export interface Citation {
  chunkId: string;
  documentId: string;
  chunkIndex: number;
  startOffset: number;
  endOffset: number;
  snippet: string;
}

export interface AnswerResult {
  runId: string;
  answer: string;
  citations: Citation[];
  confidence: number;
  metrics: {
    latencyMs: number;
    promptTokensEstimate: number;
    completionTokensEstimate: number;
  };
  traceSummary: string;
  provider?: string;
  toolTrace?: AgentTraceStep[];
}

export interface AgentTraceStep {
  stepIndex: number;
  toolName: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
}

export interface DocumentChunk {
  id: string;
  documentId: string;
  chunkIndex: number;
  startOffset: number;
  endOffset: number;
  content: string;
  tokenCount: number;
  createdAt: string;
}

export interface DocumentSummary {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  status: string;
  chunkCount: number;
  parsedAt: string;
  indexedAt: string | null;
  createdAt: string;
  updatedAt: string;
  errorMessage?: string | null;
}

export interface DocumentDetail extends DocumentSummary {
  preview: string;
  normalizedTextLength: number;
  chunks: DocumentChunk[];
  recentRuns: Array<{
    id: string;
    mode: string;
    question: string;
    createdAt: string;
    latencyMs: number;
    confidence: number;
  }>;
}

export interface ExperimentResponse {
  question: string;
  documentId: string | null;
  documentIds?: string[];
  runs: Array<{
    label: string;
    config: Record<string, unknown>;
    result: AnswerResult;
  }>;
  summary: Array<{
    label: string;
    confidence: number;
    latencyMs: number;
  }>;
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

  getStatus(): Observable<StatusResponse> {
    return this.http.get<StatusResponse>(`${this.apiUrl}/status`);
  }

  getDocuments(): Observable<DocumentSummary[]> {
    return this.http.get<DocumentSummary[]>(`${this.apiUrl}/files`);
  }

  getDocument(id: string): Observable<DocumentDetail> {
    return this.http.get<DocumentDetail>(`${this.apiUrl}/files/${id}`);
  }

  uploadDocument(file: File): Observable<DocumentDetail> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<DocumentDetail>(`${this.apiUrl}/files/upload`, formData);
  }

  indexDocument(id: string, chunkSize: number, overlap: number): Observable<DocumentDetail> {
    return this.http.post<DocumentDetail>(`${this.apiUrl}/files/${id}/index`, {
      chunkSize,
      overlap
    });
  }

  unindexDocument(id: string): Observable<DocumentDetail> {
    return this.http.delete<DocumentDetail>(`${this.apiUrl}/files/${id}/index`);
  }

  askQuestion(payload: Record<string, unknown>): Observable<AnswerResult> {
    return this.http.post<AnswerResult>(`${this.apiUrl}/qa/ask`, payload);
  }

  runExperiment(payload: Record<string, unknown>): Observable<ExperimentResponse> {
    return this.http.post<ExperimentResponse>(`${this.apiUrl}/experiments/run`, payload);
  }

  agentAsk(payload: Record<string, unknown>): Observable<AnswerResult> {
    return this.http.post<AnswerResult>(`${this.apiUrl}/agent/ask`, payload);
  }
}
