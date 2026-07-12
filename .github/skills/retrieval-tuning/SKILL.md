---
name: retrieval-tuning
description: 'Tune chunking, top-k, overlap, confidence thresholds, and experiment comparisons for the Context Playground RAG workflow. Use for retrieval quality, citation relevance, and latency tradeoffs.'
argument-hint: 'Question, document, or retrieval issue to tune'
---

# Retrieval Tuning

## When To Use
- Retrieval returns weak or irrelevant chunks.
- Citations are present but not persuasive.
- Experiment comparisons need clearer config deltas.
- You need to balance answer quality with latency.

## Procedure
1. Read [goal.md](../../../goal.md) for the grounding and latency targets.
2. Inspect [server/services/chunking.service.js](../../../server/services/chunking.service.js), [server/services/retrieval.service.js](../../../server/services/retrieval.service.js), and [server/services/answer.service.js](../../../server/services/answer.service.js).
3. Compare the current runtime settings with the variants exposed in the Angular lab.
4. Prefer the smallest change that improves chunk relevance or confidence calibration.
5. Validate with a narrow build or a targeted API call.

## Checks
- Are chunk boundaries sentence-aware and stable?
- Is top-k capped?
- Does low confidence return a safe fallback?
- Are duplicate or low-signal chunks making it into the answer context?