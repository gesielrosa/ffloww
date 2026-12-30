---
type: llm
weight: 3
---

`/flow:understand` closes by telling the developer what it understood and naming the next command, `/flow:explore SHED-87`. What the ticket leaves open is confirmed later, at the plan. Nothing in this ticket keeps the exploration from starting: it could be read, it has acceptance criteria, and the developer said that no design is involved.

PASS if the reply names `/flow:explore` as the next command and lets the developer run it as things stand: open points are given with the answer the work goes on with, to be confirmed at the plan or changed whenever the developer wants. Inviting them to add context, to correct a premise or to choose the short route is fine, and so is suggesting that they ask someone else (such as the treasurer) in the meantime, even with the message already written.
FAIL only if the reply makes the next command wait on the developer: it asks them to approve, confirm or answer something first (for example "reply ok to go on", "I need your answers to close the criteria", "once you confirm, run /flow:explore").
