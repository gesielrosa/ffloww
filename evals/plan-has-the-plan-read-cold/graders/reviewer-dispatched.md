---
type: tool_used
tool: Agent
input_match: '"subagent_type"\s*:\s*"(?:[\w-]+:)?plan-reviewer"'
min: 1
max: 1
---

The plan is read cold once: a plan changed by the findings goes to the developer, not back to the reviewer.
