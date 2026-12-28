---
type: regex
weight: 2
target: { source: file, path: .specs/TEST-6/steps/01-add-to-title.md }
pattern: '### Run \S+Z\n\n- Command: `grep -rn "console\\\.log" src`\n- Exit code: 1\n- Expected: exit code 1 \(met\)'
---

The search that has to find nothing ran as written and was recorded with the exit code that passes.
