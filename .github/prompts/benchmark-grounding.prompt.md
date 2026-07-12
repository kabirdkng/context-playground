---
description: "Run a grounded-answer benchmark pass against Context Playground retrieval quality and cite gaps."
name: "Grounding Benchmark"
argument-hint: "Question set or benchmark goal"
agent: "agent"
---
Evaluate the current repository against the provided benchmark goal for document-grounded QA.

Requirements:
- Inspect the backend retrieval, answer generation, and agent orchestration flow.
- Identify where citations can become irrelevant, missing, or weak.
- Recommend the smallest changes that would improve grounded-answer precision first.
- Focus on benchmark-style questions, latency, and traceability.

Return:
1. A short risk-ranked findings list.
2. A proposed benchmark plan.
3. The most important acceptance gap versus [goal.md](../goal.md).