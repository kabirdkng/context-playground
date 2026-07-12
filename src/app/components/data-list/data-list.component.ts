import { Component, OnInit } from '@angular/core';
import {
  AnswerResult,
  ApiService,
  DocumentDetail,
  DocumentSummary,
  ExperimentResponse
} from '../../services/api.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';

@Component({
  selector: 'app-data-list',
  templateUrl: './data-list.component.html',
  styleUrls: ['./data-list.component.scss']
})
export class DataListComponent implements OnInit {
  documents: DocumentSummary[] = [];
  selectedDocument: DocumentDetail | null = null;
  selectedDocumentIds: string[] = [];
  selectedFile: File | null = null;
  isLoading = false;
  isUploading = false;
  isIndexing = false;
  isUnindexing = false;
  isAnswering = false;
  isRunningAgent = false;
  isRunningExperiment = false;
  uploadError = '';
  questionError = '';
  latestAnswer: AnswerResult | null = null;
  latestAgentAnswer: AnswerResult | null = null;
  experimentResult: ExperimentResponse | null = null;
  form!: FormGroup;

  constructor(
    private apiService: ApiService,
    private formBuilder: FormBuilder
  ) {
    this.form = this.formBuilder.group({
      question: ['', [Validators.required, Validators.minLength(3)]],
      chunkSize: [900, [Validators.required, Validators.min(300)]],
      overlap: [1, [Validators.required, Validators.min(0)]],
      topK: [4, [Validators.required, Validators.min(1), Validators.max(8)]],
      keywordBoost: [0.2, [Validators.required, Validators.min(0)]],
      confidenceThreshold: [0.28, [Validators.required, Validators.min(0), Validators.max(1)]],
      compareChunkSize: [1200, [Validators.required, Validators.min(300)]],
      compareTopK: [6, [Validators.required, Validators.min(1), Validators.max(8)]],
      preferOllama: [false]
    });
  }

  ngOnInit(): void {
    this.loadDocuments();
  }

  get hasSelectedDocument(): boolean {
    return Boolean(this.selectedDocument);
  }

  get selectedIndexedDocumentIds(): string[] {
    const indexedIds = new Set(
      this.documents
        .filter((document) => document.status === 'indexed' && document.chunkCount > 0)
        .map((document) => document.id)
    );

    return this.selectedDocumentIds.filter((id) => indexedIds.has(id));
  }

  get selectedScopeCount(): number {
    return this.selectedDocumentIds.length;
  }

  get hasIndexedSelection(): boolean {
    return this.selectedIndexedDocumentIds.length > 0;
  }

  get hasQuestion(): boolean {
    const question = this.form.get('question')?.value;
    return typeof question === 'string' && question.trim().length >= 3;
  }

  get canIndex(): boolean {
    return this.hasSelectedDocument && !this.isIndexing && !this.isDocumentIndexed;
  }

  get canUnindex(): boolean {
    return this.hasSelectedDocument && this.isDocumentIndexed && !this.isUnindexing;
  }

  get canAsk(): boolean {
    return this.hasIndexedSelection && this.hasQuestion && !this.isAnswering;
  }

  get canCompare(): boolean {
    return this.hasIndexedSelection && this.hasQuestion && !this.isRunningExperiment;
  }

  get canRunAgent(): boolean {
    return this.hasIndexedSelection && this.hasQuestion && !this.isRunningAgent;
  }

  get isDocumentIndexed(): boolean {
    return this.selectedDocument?.status === 'indexed' && (this.selectedDocument?.chunkCount || 0) > 0;
  }

  get showAnswerPlaceholder(): boolean {
    return !this.latestAnswer;
  }

  get showAgentPlaceholder(): boolean {
    return !this.latestAgentAnswer;
  }

  loadDocuments(): void {
    this.isLoading = true;
    this.apiService.getDocuments().subscribe({
      next: (documents) => {
        this.documents = documents;
        this.isLoading = false;
        this.selectedDocumentIds = this.selectedDocumentIds.filter((id) => documents.some((document) => document.id === id));

        if (this.selectedDocument) {
          const refreshed = documents.find((document) => document.id === this.selectedDocument?.id);
          if (refreshed) {
            this.selectDocument(refreshed.id);
          }
        } else if (documents.length > 0) {
          this.selectDocument(documents[0].id);
        }

        if (this.selectedDocumentIds.length === 0 && documents.length > 0) {
          this.selectedDocumentIds = [documents[0].id];
        }
      },
      error: (error) => {
        console.error('Error loading documents:', error);
        this.isLoading = false;
      }
    });
  }

  selectDocument(id: string): void {
    this.apiService.getDocument(id).subscribe({
      next: (document) => {
        this.selectedDocument = document;
      },
      error: (error) => {
        console.error('Error loading document detail:', error);
      }
    });
  }

  toggleDocumentSelection(id: string, event?: Event): void {
    event?.stopPropagation();

    if (this.selectedDocumentIds.includes(id)) {
      this.selectedDocumentIds = this.selectedDocumentIds.filter((documentId) => documentId !== id);
      return;
    }

    this.selectedDocumentIds = [...this.selectedDocumentIds, id];
  }

  isDocumentSelected(id: string): boolean {
    return this.selectedDocumentIds.includes(id);
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedFile = input.files?.[0] || null;
    this.uploadError = '';
  }

  clearResults(): void {
    this.latestAnswer = null;
    this.latestAgentAnswer = null;
    this.experimentResult = null;
  }

  uploadDocument(): void {
    if (!this.selectedFile) {
      this.uploadError = 'Choose a PDF or DOCX file first.';
      return;
    }

    this.isUploading = true;
    this.apiService.uploadDocument(this.selectedFile).subscribe({
      next: (document) => {
        this.isUploading = false;
        this.selectedFile = null;
        this.clearResults();
        this.selectedDocument = document;
        this.loadDocuments();
      },
      error: (error) => {
        console.error('Error uploading document:', error);
        this.uploadError = error.error?.message || 'Upload failed';
        this.isUploading = false;
      }
    });
  }

  indexSelectedDocument(): void {
    if (!this.selectedDocument) {
      this.uploadError = 'Select a document to index.';
      return;
    }

    this.isIndexing = true;
    this.apiService.indexDocument(
      this.selectedDocument.id,
      this.form.value.chunkSize,
      this.form.value.overlap
    ).subscribe({
      next: (document) => {
        this.selectedDocument = document;
        this.isIndexing = false;
        this.clearResults();
        this.loadDocuments();
      },
      error: (error) => {
        console.error('Error indexing document:', error);
        this.uploadError = error.error?.message || 'Indexing failed';
        this.isIndexing = false;
      }
    });
  }

  unindexSelectedDocument(): void {
    if (!this.selectedDocument) {
      this.uploadError = 'Select a document to unindex.';
      return;
    }

    this.isUnindexing = true;
    this.apiService.unindexDocument(this.selectedDocument.id).subscribe({
      next: (document) => {
        this.selectedDocument = document;
        this.isUnindexing = false;
        this.clearResults();
        this.loadDocuments();
      },
      error: (error) => {
        console.error('Error unindexing document:', error);
        this.uploadError = error.error?.message || 'Unindexing failed';
        this.isUnindexing = false;
      }
    });
  }

  askQuestion(): void {
    if (this.form.invalid) {
      this.questionError = 'Fix the retrieval settings and question before asking.';
      return;
    }

    if (!this.selectedDocument) {
      this.questionError = 'Select an indexed document before asking a question.';
      return;
    }

    if (!this.hasIndexedSelection) {
      this.questionError = 'Select at least one indexed document before asking a question.';
      return;
    }

    this.questionError = '';
    this.clearResults();
    this.isAnswering = true;

    this.apiService.askQuestion(this.buildQuestionPayload()).subscribe({
      next: (result) => {
        this.latestAnswer = result;
        this.isAnswering = false;
      },
      error: (error) => {
        console.error('Error asking question:', error);
        this.questionError = error.error?.message || 'Question failed';
        this.isAnswering = false;
      }
    });
  }

  runComparison(): void {
    if (!this.selectedDocument) {
      this.questionError = 'Choose at least one document before comparing runs.';
      return;
    }

    if (!this.hasIndexedSelection) {
      this.questionError = 'Select at least one indexed document before comparing runs.';
      return;
    }

    this.questionError = '';
    this.isRunningExperiment = true;
    this.latestAnswer = null;
    this.latestAgentAnswer = null;
    this.experimentResult = null;
    this.apiService.runExperiment({
      question: this.form.value.question,
      documentId: this.selectedIndexedDocumentIds.length === 1 ? this.selectedIndexedDocumentIds[0] : null,
      documentIds: this.selectedIndexedDocumentIds,
      baseline: this.buildConfig(),
      variants: [
        {
          label: 'Wider Context',
          ...this.buildConfig(),
          chunkSize: this.form.value.compareChunkSize,
          topK: this.form.value.compareTopK
        }
      ]
    }).subscribe({
      next: (result) => {
        this.experimentResult = result;
        this.isRunningExperiment = false;
      },
      error: (error) => {
        console.error('Error running experiment:', error);
        this.questionError = error.error?.message || 'Experiment failed';
        this.isRunningExperiment = false;
      }
    });
  }

  runAgentMode(): void {
    if (this.form.invalid) {
      this.questionError = 'Enter a question first.';
      return;
    }

    if (!this.selectedDocument) {
      this.questionError = 'Choose at least one document before running agent mode.';
      return;
    }

    if (!this.hasIndexedSelection) {
      this.questionError = 'Select at least one indexed document before running agent mode.';
      return;
    }

    this.questionError = '';
    this.isRunningAgent = true;
    this.latestAnswer = null;
    this.experimentResult = null;
    this.latestAgentAnswer = null;
    this.apiService.agentAsk({
      question: this.form.value.question,
      documentId: this.selectedIndexedDocumentIds.length === 1 ? this.selectedIndexedDocumentIds[0] : null,
      documentIds: this.selectedIndexedDocumentIds,
      config: this.buildConfig()
    }).subscribe({
      next: (result) => {
        this.latestAgentAnswer = result;
        this.isRunningAgent = false;
      },
      error: (error) => {
        console.error('Error running agent mode:', error);
        this.questionError = error.error?.message || 'Agent mode failed';
        this.isRunningAgent = false;
      }
    });
  }

  private buildQuestionPayload(): Record<string, unknown> {
    return {
      question: this.form.value.question,
      documentId: this.selectedIndexedDocumentIds.length === 1 ? this.selectedIndexedDocumentIds[0] : null,
      documentIds: this.selectedIndexedDocumentIds,
      ...this.buildConfig()
    };
  }

  private buildConfig(): Record<string, unknown> {
    return {
      chunkSize: this.form.value.chunkSize,
      overlap: this.form.value.overlap,
      topK: this.form.value.topK,
      keywordBoost: this.form.value.keywordBoost,
      confidenceThreshold: this.form.value.confidenceThreshold,
      preferOllama: this.form.value.preferOllama
    };
  }

  trackDocument(_: number, document: DocumentSummary): string {
    return document.id;
  }

  formatConfidence(value: number | null | undefined): string {
    return value === null || value === undefined ? '0.00' : value.toFixed(2);
  }

  formatMetric(value: unknown): string {
    return typeof value === 'number' ? `${value}` : 'n/a';
  }

  asEntries(value: Record<string, unknown>): Array<{ key: string; value: unknown }> {
    return Object.entries(value).map(([key, entryValue]) => ({ key, value: entryValue }));
  }
}
