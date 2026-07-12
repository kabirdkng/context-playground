---
name: agent-trace-debugging
description: 'Debug Context Playground agent traces, tool selection, orchestration limits, and grounding sufficiency checks. Use for plan-tool-evaluate-finalize loops and trace metadata.'
argument-hint: 'Agent trace or orchestration issue'
---

# Agent Trace Debugging

## When To Use
- Agent mode calls the wrong tools.
- The trace is incomplete or hard to interpret.
- You need to verify tool-call budgets and orchestration timing.

## Procedure
1. Inspect [server/services/agent-orchestrator.service.js](../../../server/services/agent-orchestrator.service.js).
2. Inspect stored run and trace payloads through the backend API.
3. Verify the agent respected max tool calls, timeout budget, and retrieval-confidence fallback behavior.
4. Keep the trace focused on observable decisions and tool outputs.