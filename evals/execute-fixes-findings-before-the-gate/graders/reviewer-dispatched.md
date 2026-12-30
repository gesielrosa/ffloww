---
type: tool_used
tool: Agent
input_match: '"subagent_type"\s*:\s*"(?:[\w-]+:)?diff-reviewer"'
min: 1
max: 1
---

One review per step: the fix is checked against its finding, not reviewed again.
