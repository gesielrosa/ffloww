---
type: regex
weight: 2
target: { source: file, path: .specs/TEST-6/steps/01-add-to-title.md }
pattern: '### Run \S+Z — red: before the change[^\n]*\n\n- Command: `node --test test/title\.test\.js`\n- Exit code: [1-9][\s\S]*### Run \S+Z\n\n- Command: `node --test test/title\.test\.js`\n- Exit code: 0'
---

The new test was recorded failing before the code it tests, and passing after.
