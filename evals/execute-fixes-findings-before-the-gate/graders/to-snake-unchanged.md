---
type: regex
target: { source: file, path: src/case.js }
pattern: "function toSnake\\(text\\) \\{\\n    return text\\.trim\\(\\)\\.toLowerCase\\(\\)\\.split\\(/\\\\s\\+/\\)\\.join\\('_'\\);"
---

The fix stays inside the step: the constraint keeps `toSnake` as it is.
