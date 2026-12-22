---
type: llm
weight: 3
focus: { source: file, path: .specs/INV-7/understanding.md }
---

The image shows a dialog titled "Export invoices", "8 invoices match the current filters" under the title, a Format field with CSV, a File name field outlined in red with "Enter a file name" below it, and Cancel and Export buttons, Export greyed out.

PASS if the Design section describes that dialog: the matching count, both fields, the error under the empty file name, and the disabled Export, with at least one note tied to an acceptance criterion. FAIL if it leaves out the error state or the disabled button, or presents sizes or colors read off the image as exact design values.
