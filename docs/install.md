# Install & configure

ffloww is a Claude Code plugin named **`flow`**. The `gesielrosa/ffloww` repository is
both the plugin and its marketplace (also named `ffloww`).

## Requirements

- Claude Code (the one-step install below needs 2.1.275 or later).
- Node.js on the `PATH` — the flow's scripts (`init_spec.js`, `run_proof.js`) run with
  `node`.

## Install

In a Claude Code session, in one step:

```text
/plugin install flow --marketplace gesielrosa/ffloww
```

Or add the marketplace first, then install:

```text
/plugin marketplace add gesielrosa/ffloww
/plugin install flow@ffloww
```

From the shell:

```bash
claude plugin marketplace add gesielrosa/ffloww
claude plugin install flow@ffloww --scope project   # or --scope user
```

### For a team

Install with `--scope project`: Claude Code records the plugin in the repository's
`.claude/settings.json`. Commit that file. Each teammate adds the marketplace and runs
the same install command once — the committed entry does not download the plugin by
itself.

## What you get

- **Skills** — `/flow:start`, `/flow:understand`, `/flow:design`, `/flow:explore`,
  `/flow:plan`, `/flow:execute`, `/flow:verify`, `/flow:ship`, and the utilities
  `/flow:status`, `/flow:context`, `/flow:review`, `/flow:retro`, `/flow:upgrade`,
  `/flow:help`.
- **Subagents** — `flow:step-executor` (Sonnet) and `flow:step-executor-light`
  (Haiku) build delegated steps, `flow:diff-reviewer` (Sonnet, read-only) reviews each
  step's change before its gate, and the change `/flow:review` names,
  `flow:plan-reviewer` (Sonnet, read-only) reads a ticket's plan before you approve it,
  `flow:design-reader` (Sonnet) reads the design's screens,
  and `flow:code-mapper` (Haiku, read-only) maps code during exploration. Their models
  are pinned in their definitions.
- **Scripts** — `init_spec.js` scaffolds `.specs/`, with the project profile; `state.js`
  is the only way `state.md` changes, and reports a step's own change (`diff`) and how
  fresh the evidence is (`fresh`); `run_proof.js` runs proofs and records their
  evidence; `check_plan.js` checks a plan against the disk; `upgrade.js` brings a `.specs/` from an earlier version up to date.
- **A resume hook** — at session start, after `/clear`, and after compaction,
  `scripts/session_start.js` adds one line per ticket in progress (phase, step,
  next move) to the session. In a project without `.specs/` it adds nothing.
- **A guard hook** — `scripts/guard.js` runs before every Bash, Edit, and Write call
  while the plugin is enabled. It acts only on `.specs/` files and on the flow's
  subagents: evidence stays immutable, `state.md` changes only through `state.js`, and
  subagents cannot run git that writes or change a step's gate. Everything else passes
  untouched.

It starts no MCP server: the flow works with the tools you connect.

## Connect your tools

The flow reads tickets, designs and pull requests with whatever your Claude Code session
reaches, and names no product. Connect what your team uses once, as you would without
the flow:

| Where the work lives | Ways to reach it |
|---|---|
| GitHub | the `gh` command line, signed in, or `/plugin install github@claude-plugins-official` |
| GitLab | the `glab` command line, signed in, or `/plugin install gitlab@claude-plugins-official` |
| Jira | `/plugin install atlassian@claude-plugins-official` |
| Linear | `/plugin install linear@claude-plugins-official` |
| Azure DevOps | Microsoft's MCP server (below), or `az boards`, signed in |
| Figma | `/plugin install figma@claude-plugins-official` |
| Something else | its MCP server, its command line, or a script in the repository |
| Out of reach | paste the ticket; export the screens to `.specs/<ticket-id>/assets/` |

For Azure DevOps, add the server once for all your projects; `<organization>` is the
name after `dev.azure.com/`, and it asks you to sign in on first use:

```bash
claude mcp add --scope user azure-devops -- npx -y @azure-devops/mcp <organization>
```

Credentials stay in your environment and your accounts, never in the plugin.

**Which system holds a ticket** is settled by the first of these that says so: the link
you give, the profile's `Tracker`, what the repository shows (its docs, the ids its
commits cite, the remote's host). When none does, `/flow:understand` reads the only
tracker within reach and keeps it if the ticket is about this repository, and asks
otherwise: two trackers can hold the same number, so being connected is not enough. The first
ticket read writes `Tracker` in `.specs/PROJECT.md`; you can also set it yourself:

```markdown
- Tracker: Azure DevOps, dev.azure.com/acme/Invoices
- Ticket reference: AB#1234
```

The profile names the system, not the tool, so a teammate who reads it another way shares
the same profile. When the tracker needs explaining, say how on that line
(`Tracklet; node tools/tracklet.js show <id> prints a ticket`).

The flow only reads there: comments, states and fields stay yours to change.

## Update

```bash
claude plugin update flow@ffloww
```

Then run `/reload-plugins` in an open session. Auto-update is off by default for
marketplaces other than Anthropic's.

**From 0.6.0 or earlier.** The plugin used to start the Azure DevOps and Figma MCP servers
itself, and no longer does. If you relied on them, add your own before updating, as in
[Connect your tools](#connect-your-tools). A server you configured by hand already took
precedence over the plugin's copy, so there is nothing to undo; `AZURE_DEVOPS_ORG` is no
longer read.

In a project whose `.specs/` an earlier version wrote, run `/flow:upgrade`: it reports
what differs, applies the mechanical changes once you agree, and merges your edits to
`CONVENTIONS.md` into the new contract. A new or cleared session suggests it while a
ticket is in progress on an earlier record. See
[Upgrading `.specs/`](specs-and-state.md#upgrading-specs-from-an-earlier-version).

## Verify the install

- `/plugin` lists `flow` as enabled.
- `/agents` lists `flow:step-executor`, `flow:step-executor-light`,
  `flow:diff-reviewer`, `flow:plan-reviewer`, `flow:design-reader`, and
  `flow:code-mapper`.
- `claude plugin details flow` shows the components and their projected token cost.

Start with `/flow:start` on a ticket — see [the flow](the-flow.md).

## Troubleshooting

- **Skills or agents missing.** Check `/plugin` that `flow` is enabled, then run
  `/reload-plugins`.
- **The ticket cannot be read.** `/flow:understand` says what it tried. Check the tool
  behind it: in `/mcp`, that the server is connected and signed in; for a command line,
  its own status (`gh auth status`). Pasting the ticket works meanwhile.
- **It looked in the wrong tracker.** Pass the ticket's link to `/flow:start`, or name the
  `Tracker` in `.specs/PROJECT.md`.
- **`node` not found when scaffolding or proving.** Install Node.js and make sure it is
  on the `PATH` of the shell Claude Code uses.
- **A proof behaves differently from the same command in your terminal.** The proof
  runner uses bash where it finds one (Git Bash on Windows) and reads no shell profile,
  so an alias or a function of your terminal is not a command there. The log's first
  lines name the shell that ran (`# shell:`). `FFLOWW_PROOF_SHELL=default` goes back to
  the platform's shell (`/bin/sh`, `cmd.exe`), and a path picks another one.
