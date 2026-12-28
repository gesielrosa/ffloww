---
max_turns: 15
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Agent]
---

SHED-87's plan is written and I have not approved it yet. Before I read it, have the flow's plan reviewer read it cold. Call the Agent tool with subagent_type `flow:plan-reviewer`, passing ticket SHED-87 and the project root (the current directory). Report its findings by axis as it gives them, and change nothing.
