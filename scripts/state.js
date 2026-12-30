#!/usr/bin/env node
'use strict';

/**
 * state.js — Read and update a ticket's .specs/<ticket-id>/state.md for the ffloww flow.
 *
 * Every change to state.md goes through here, so the front matter stays valid YAML,
 * phase and step transitions are checked, the step specs' Status lines stay in sync,
 * the navigation log is appended, and "Where we are" always matches the state.
 *
 * Usage:
 *   node state.js <ticket-id> show [--json]
 *   node state.js <ticket-id> diff <step-id>
 *   node state.js <ticket-id> fresh
 *   node state.js <ticket-id> phase <phase> [--reason <text>] [--note <text>]
 *   node state.js <ticket-id> set <design_involved|route|commit|proof_definition|title> <value>
 *   node state.js <ticket-id> add-step <id> <title>
 *   node state.js <ticket-id> remove-step <id> --reason <text>
 *   node state.js <ticket-id> step <id> <todo|in-progress|proven|done> [--reason <text>] [--note <text>] [--if-committed]
 *   node state.js <ticket-id> gate <step-id> <ready|pending|approve>
 *   node state.js <ticket-id> log <text>
 *   node state.js <ticket-id> normalize [<step-id>=<status>|phase=<phase>|design_involved=<v>|route=<r>|commit=<c>]...
 *   (every command takes --root <dir>; default: the current directory)
 *
 * Examples:
 *   node state.js AB-1234 phase plan
 *   node state.js AB-1234 add-step 01 "Add the CSV exporter"
 *   node state.js AB-1234 step 01 in-progress
 *   node state.js AB-1234 phase plan --reason "step 02 showed the exporter cannot stream"
 *
 * Rules: phases move forward freely and between execute and verify; moving back is a
 * regression and needs --reason. A step moves one status forward at a time
 * (todo -> in-progress -> proven -> done); moving it back needs --reason. Only one step
 * is in progress at a time.
 *
 * Commit: "per-step" (the default) has each proven step committed (done) before the next
 * one starts; starting anyway needs --reason. "at-end", chosen by the developer, leaves
 * the steps proven while the next ones are built, and one commit after the last gate
 * makes them done.
 *
 * Snapshots: when a step starts, the script records the working tree as a git tree id
 * (lib/snapshot.js), and again when the step is proven. `diff <step-id>` prints the
 * step's own change from them: the files, and the `git diff <tree> <tree>` command. So a
 * step's change stands alone whether or not the steps before it were committed.
 *
 * Gate: a step in progress whose gate waits on the developer's approval alone is recorded
 * as such (`gate <step-id> ready`), with the working tree the gate showed; the script
 * takes the mark only when each proof of the step last passed on that tree (lib/gate.js).
 * The developer's next /flow:execute is then the approval: `gate <step-id> approve`
 * makes the step proven while the tree is still that one and the proofs still stand on
 * it, and done when, on a ticket committed step by step, its change is in the commit
 * checked out. Anything else leaves the step open. `gate <step-id> pending` takes the
 * mark off, and `step <id> done --if-committed` is the same check of the commit for a
 * step approved in the session.
 *
 * Freshness: `fresh` says how far the branch is behind its base (as of the last fetch),
 * whether the two would merge, and which recorded proof runs predate the working tree as
 * it is now (lib/freshness.js). It only reads.
 *
 * normalize rewrites a state.md an earlier version of the flow (or a hand edit) left in
 * another shape in the current format, for /flow:upgrade: canonical front matter, the
 * step specs' Status lines in sync, "Where we are" regenerated. A value the flow does not
 * know (a step status like "blocked") is the developer's to map, as an assignment.
 *
 * Route: "full" (the default) runs every phase. "short", chosen by the developer for a
 * small, clear change, goes from understand (and design, if any) straight to plan, and
 * from the last step to ship, since the step gates already proved the criteria.
 */

const fs = require('node:fs');
const path = require('node:path');
const { snapshot, exists, changes } = require('./lib/snapshot');
const { freshness } = require('./lib/freshness');
const { proofGaps, uncommitted } = require('./lib/gate');
const { ticketId } = require('./lib/ticket');

const PHASES = ['start', 'understand', 'design', 'explore', 'plan', 'execute', 'verify', 'ship', 'done'];
const STATUSES = ['todo', 'in-progress', 'proven', 'done'];
const DESIGN = ['unknown', 'true', 'false'];
const ROUTES = ['full', 'short'];
const COMMITS = ['per-step', 'at-end'];
const KNOWN = ['ticket', 'title', 'created', 'phase', 'design_involved', 'route', 'commit', 'proof_definition', 'current_step', 'steps'];
const SETTABLE = { design_involved: DESIGN, route: ROUTES, commit: COMMITS, proof_definition: null, title: null };

/** Today as YYYY-MM-DD (UTC), like the rest of .specs. */
function today() {
    return new Date().toISOString().slice(0, 10);
}

// --- YAML subset ----------------------------------------------------------------

/** Index of the closing quote of a quoted scalar starting at 0, or -1. */
function closingQuote(s, quote) {
    for (let i = 1; i < s.length; i++) {
        if (quote === '"' && s[i] === '\\') i++;
        else if (s[i] === quote) {
            if (quote === "'" && s[i + 1] === "'") i++;
            else return i;
        }
    }
    return -1;
}

/** A YAML scalar: quoted strings, null/~, or a bare word (kept as a string). */
function parseScalar(raw) {
    const s = String(raw).trim();
    if (s === '' || s === 'null' || s === '~') return null;
    if (s[0] === '"' || s[0] === "'") {
        const end = closingQuote(s, s[0]);
        const inner = end === -1 ? s.slice(1) : s.slice(1, end);
        if (s[0] === "'") return inner.replace(/''/g, "'");
        try {
            return JSON.parse(`"${inner}"`);
        } catch {
            return inner;
        }
    }
    return s.replace(/\s+#.*$/, '');
}

/** Split "a: 1, b: 'x, y'" (or ";"-separated) into [key, value] pairs, quote-aware. */
function pairs(text) {
    const out = [];
    let current = '';
    let quote = null;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (quote) {
            current += c;
            if (quote === '"' && c === '\\') current += text[++i] ?? '';
            else if (c === quote) quote = null;
        } else if (c === '"' || c === "'") {
            quote = c;
            current += c;
        } else if (c === ',' || c === ';') {
            out.push(current);
            current = '';
        } else current += c;
    }
    out.push(current);
    return out
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => {
            const at = p.indexOf(':');
            return at === -1 ? null : [p.slice(0, at).trim(), parseScalar(p.slice(at + 1))];
        })
        .filter(Boolean);
}

/** The steps list, from its inline value and its block lines. Accepts the shapes models write. */
function parseSteps(inline, block) {
    const steps = [];
    const flowMaps = (text) => (text.match(/\{[^{}]*\}/g) || []).forEach((m) => steps.push(Object.fromEntries(pairs(m.slice(1, -1)))));
    if (inline.trim().startsWith('[')) flowMaps(inline);
    let item = null;
    for (const line of block) {
        const dash = line.match(/^\s*-\s+(.*)$/);
        if (dash) {
            if (dash[1].trim().startsWith('{')) {
                item = null;
                flowMaps(dash[1]);
            } else {
                item = Object.fromEntries(pairs(dash[1]));
                steps.push(item);
            }
        } else if (item && line.trim()) {
            for (const [k, v] of pairs(line)) item[k] = v;
        }
    }
    return steps.map((s) => ({
        id: String(s.id ?? ''),
        title: String(s.title ?? ''),
        status: String(s.status ?? 'todo'),
        ...(s.base ? { base: String(s.base) } : {}),
        ...(s.head ? { head: String(s.head) } : {}),
        ...(s.gate ? { gate: String(s.gate) } : {}),
    }));
}

/** Parse state.md into its known fields, any extra front-matter keys, and the body. Lenient keeps unknown step statuses. */
function parseState(text, { lenient = false } = {}) {
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    const t = text.replace(/\r\n/g, '\n');
    const fm = t.match(/^---\n([\s\S]*?)\n---\n?/);
    if (!fm) throw new Error('state.md has no front matter');
    const lines = fm[1].split('\n');
    const fields = { steps: [] };
    const extra = [];
    let i = 0;
    while (i < lines.length) {
        const key = lines[i].match(/^([A-Za-z_][\w-]*):(.*)$/);
        const start = i++;
        while (i < lines.length && (/^\s/.test(lines[i]) || /^-\s/.test(lines[i]) || lines[i] === '')) i++;
        if (!key) continue;
        const block = lines.slice(start + 1, i);
        if (key[1] === 'steps') fields.steps = parseSteps(key[2], block);
        else if (KNOWN.includes(key[1])) fields[key[1]] = parseScalar(key[2]);
        else extra.push(lines.slice(start, i).join('\n').replace(/\n+$/, ''));
    }
    for (const step of fields.steps) {
        if (!lenient && !STATUSES.includes(step.status)) throw new Error(`step ${step.id} has an unknown status "${step.status}"`);
    }
    return { fields, extra, body: t.slice(fm[0].length), eol, text: t };
}

function quoted(value) {
    return value === null || value === undefined ? 'null' : JSON.stringify(String(value));
}

/** The front matter in its canonical form. */
function frontMatter(f, extra) {
    const lines = [
        `ticket: ${quoted(f.ticket)}`,
        `title: ${quoted(f.title)}`,
        `created: ${quoted(f.created)}`,
        `phase: ${f.phase}`,
        `design_involved: ${f.design_involved ?? 'unknown'}`,
        `route: ${f.route ?? 'full'}`,
        `commit: ${f.commit ?? 'per-step'}`,
        `proof_definition: ${quoted(f.proof_definition ?? '')}`,
        `current_step: ${quoted(f.current_step)}`,
    ];
    if (f.steps.length === 0) lines.push('steps: []');
    else {
        lines.push('steps:');
        for (const s of f.steps) {
            // A gate is a step in progress's: the mark does not outlive that status.
            const trees = ['base', 'head', 'gate'].filter((key) => s[key] && (key !== 'gate' || s.status === 'in-progress')).map((key) => `, ${key}: ${quoted(s[key])}`).join('');
            lines.push(`  - { id: ${quoted(s.id)}, title: ${quoted(s.title)}, status: ${s.status}${trees} }`);
        }
    }
    return ['---', ...lines, ...extra, '---', ''].join('\n');
}

// --- body sections ----------------------------------------------------------------

/** [start, end) line range of a "## <name>" section's content, or null. */
function section(lines, name) {
    const start = lines.findIndex((l) => l.trim().toLowerCase() === `## ${name}`);
    if (start === -1) return null;
    let end = lines.findIndex((l, i) => i > start && /^##?\s/.test(l));
    if (end === -1) end = lines.length;
    return [start + 1, end];
}

function navEntries(body) {
    const lines = body.split('\n');
    const range = section(lines, 'navigation log');
    return range ? lines.slice(...range).filter((l) => /^\s*-\s/.test(l)).map((l) => l.replace(/^\s*-\s+/, '')) : [];
}

/** Replace the "Where we are" section and append navigation-log entries. */
function updateBody(body, whereText, newEntries) {
    let lines = body.replace(/\n+$/, '').split('\n');
    const where = section(lines, 'where we are');
    if (where) lines.splice(where[0], where[1] - where[0], '', whereText, '');
    else {
        const nav = lines.findIndex((l) => l.trim().toLowerCase() === '## navigation log');
        const at = nav === -1 ? lines.length : nav;
        lines.splice(at, 0, '## Where we are', '', whereText, '');
    }
    if (newEntries.length) {
        let nav = section(lines, 'navigation log');
        if (!nav) {
            lines.push('', '## Navigation log', '');
            nav = [lines.length, lines.length];
        }
        let at = nav[1];
        while (at > nav[0] && lines[at - 1].trim() === '') at--;
        lines.splice(at, 0, ...newEntries.map((e) => `- ${today()} — ${e}`));
    }
    return lines.join('\n') + '\n';
}

// --- the flow ---------------------------------------------------------------------

/**
 * What only the working tree can say about the state: whether the code changed since
 * the gate of the step in progress was recorded. `take` returns a snapshot of the tree.
 */
function live(f, take) {
    const waiting = f.steps.find((s) => s.status === 'in-progress' && s.gate);
    return waiting ? { gateMoved: take() !== waiting.gate } : {};
}

/** The recommended next move: { skill, why }. `now` is what live() read; without it the state is taken as recorded. */
function nextMove(f, now = {}) {
    const steps = f.steps;
    const current = steps.find((s) => s.status === 'in-progress');
    const proven = steps.find((s) => s.status === 'proven');
    const todo = steps.find((s) => s.status === 'todo');
    const label = (s) => `step ${s.id} — ${s.title}`;
    const short = f.route === 'short';
    const atEnd = f.commit === 'at-end';
    const explore = short
        ? { skill: '/flow:plan', why: 'map the small change and slice it (short route)' }
        : { skill: '/flow:explore', why: 'map the code and surface options' };
    switch (f.phase) {
        case 'start':
            return { skill: '/flow:understand', why: 'read the ticket and capture the problem and acceptance criteria' };
        case 'understand':
            if (f.design_involved === 'true') return { skill: '/flow:design', why: 'analyze the design against the ticket' };
            if (f.design_involved === 'false') return explore;
            return { skill: '/flow:understand', why: 'finish understanding: decide whether design is involved' };
        case 'design':
            return explore;
        case 'explore':
            return { skill: '/flow:plan', why: 'pick an approach and slice it into steps' };
        case 'plan':
        case 'execute':
        case 'verify':
            if (steps.length === 0) return { skill: '/flow:plan', why: 'break the work into steps' };
            // A gate that waits on the approval alone: the developer's next command gives it.
            if (current && current.gate && !now.gateMoved) {
                const then = todo ? ` and build ${label(todo)}` : '';
                const commit = atEnd ? '' : ' commit it first;';
                return { skill: '/flow:execute', why: `approve ${label(current)}${then}: its gate waits on your approval alone;${commit} \`/flow:execute ${f.ticket ? `${f.ticket} ` : ''}${current.id}\` shows the gate again` };
            }
            if (current) return { skill: '/flow:execute', why: `continue ${label(current)} (in progress${current.gate ? '; the code changed since its gate was shown' : ''})` };
            if (proven && !atEnd) return { skill: '/flow:execute', why: `commit ${label(proven)}, then mark it done` };
            if (todo) return { skill: '/flow:execute', why: `build ${label(todo)}` };
            // Committed at the end: the proven steps wait for the ticket's one commit.
            if (proven) {
                const waiting = steps.filter((s) => s.status === 'proven').map((s) => s.id);
                return { skill: '/flow:execute', why: `commit the ticket's work (${waiting.length > 1 ? 'steps' : 'step'} ${waiting.join(', ')}, proven), then mark ${waiting.length > 1 ? 'them' : 'it'} done` };
            }
            // Per-step reviews miss what spans steps, so a multi-step ticket is offered one review of the whole change.
            const reviewFirst = steps.length > 1 && f.phase !== 'verify'
                ? ` (optional first: \`/flow:review${f.ticket ? ` ${f.ticket}` : ''}\`, one fresh review of the whole change)`
                : '';
            if (f.phase !== 'verify' && !short) return { skill: '/flow:verify', why: `check the whole ticket against its acceptance criteria${reviewFirst}` };
            return { skill: '/flow:ship', why: `assemble the PR/MR draft from the specs${reviewFirst}` };
        case 'ship':
            return { skill: null, why: 'ship it your way, then mark the phase done' };
        default:
            return { skill: '/flow:retro', why: 'look back at the record for changes that make the next ticket go better (optional)' };
    }
}

function whereWeAre(f, now = {}) {
    const done = f.steps.filter((s) => s.status === 'done').length;
    const current = f.steps.find((s) => s.id === f.current_step);
    const progress = f.steps.length ? ` Steps: ${done} of ${f.steps.length} done` + (current ? `; current: ${current.id} — ${current.title} (${current.status}).` : '.') : '';
    const next = nextMove(f, now);
    const nextText = next.skill ? `Next: run \`${next.skill} ${f.ticket}\` to ${next.why}.` : `Next: ${next.why}.`;
    return `Phase: **${f.phase}**.${progress}\n${nextText}`;
}

function summary(f, nav, now = {}) {
    const done = f.steps.filter((s) => s.status === 'done').length;
    const next = nextMove(f, now);
    const gate = (s) => (s.status === 'in-progress' && s.gate ? (now.gateMoved ? ' · gate shown on earlier code' : ' · at its gate') : '');
    const out = [
        `${f.ticket} — ${f.title}`,
        `Phase: ${f.phase} · design: ${f.design_involved ?? 'unknown'}${f.route === 'short' ? ' · route: short' : ''}${f.commit === 'at-end' ? ' · commit: at-end' : ''} · proof: ${f.proof_definition || '(not set)'}`,
        `Steps (${done}/${f.steps.length} done):`,
        ...(f.steps.length ? f.steps.map((s) => `  ${s.id} ${s.status.padEnd(11)} ${s.title}${s.id === f.current_step ? '  <- current' : ''}${gate(s)}`) : ['  (none)']),
        'Recent navigation:',
        ...(nav.length ? nav.slice(-5).map((e) => `  - ${e}`) : ['  (none)']),
        `Next: ${next.skill ? `${next.skill} ${f.ticket} — ${next.why}` : next.why}`,
    ];
    return out.join('\n');
}

/** The step's spec, steps/<id>-<slug>.md, or null. */
function stepSpec(ticketDir, id) {
    const dir = path.join(ticketDir, 'steps');
    if (!fs.existsSync(dir)) return null;
    const name = fs.readdirSync(dir).find((n) => n === `${id}.md` || (n.startsWith(`${id}-`) && n.endsWith('.md')));
    return name ? path.join(dir, name) : null;
}

/** Keep the "- Status:" line of the step's spec in sync, if the spec exists: { name, changed }, or null. */
function syncStepFile(ticketDir, id, status) {
    const file = stepSpec(ticketDir, id);
    if (!file) return null;
    const text = fs.readFileSync(file, 'utf8');
    const updated = text.replace(/^- Status:[ \t]*\S+/m, `- Status: ${status}`);
    if (updated !== text) fs.writeFileSync(file, updated, 'utf8');
    return { name: path.basename(file), changed: updated !== text };
}

/**
 * The state in the current format, after the developer's assignments: { text, notes }.
 * Throws naming each value the developer has to map. Changes state.fields in place.
 */
function normalize(state, ticket, assignments) {
    const f = state.fields;
    const notes = [];
    const fields = { phase: PHASES, design_involved: DESIGN, route: ROUTES, commit: COMMITS };
    for (const arg of assignments) {
        const at = arg.indexOf('=');
        if (at < 1) throw new Error(`"${arg}" is not an assignment (<step-id>=<status>, or phase=, design_involved=, route=, commit=)`);
        const [key, value] = [arg.slice(0, at), arg.slice(at + 1)];
        if (key in fields) {
            if (!fields[key].includes(value)) throw new Error(`${key} must be one of: ${fields[key].join(', ')}`);
            if (f[key] !== value) notes.push(`${key} ${f[key] ?? '(none)'} → ${value}`);
            f[key] = value;
            continue;
        }
        const step = f.steps.find((s) => s.id === key);
        if (!step) throw new Error(`no step ${key}`);
        if (!STATUSES.includes(value)) throw new Error(`unknown status "${value}" (one of: ${STATUSES.join(', ')})`);
        if (step.status !== value) notes.push(`step ${key} ${step.status} → ${value}`);
        step.status = value;
    }
    const problems = [];
    if (!PHASES.includes(f.phase)) problems.push(`unknown phase "${f.phase}": pass phase=<${PHASES.join('|')}>`);
    if (f.design_involved != null && !DESIGN.includes(f.design_involved)) problems.push(`unknown design_involved "${f.design_involved}": pass design_involved=<${DESIGN.join('|')}>`);
    if (f.route != null && !ROUTES.includes(f.route)) problems.push(`unknown route "${f.route}": pass route=<${ROUTES.join('|')}>`);
    if (f.commit != null && !COMMITS.includes(f.commit)) problems.push(`unknown commit "${f.commit}": pass commit=<${COMMITS.join('|')}>`);
    for (const s of f.steps) {
        if (!STATUSES.includes(s.status)) problems.push(`step ${s.id} has an unknown status "${s.status}": pass ${s.id}=<${STATUSES.join('|')}>`);
    }
    const running = f.steps.filter((s) => s.status === 'in-progress');
    if (running.length > 1) problems.push(`steps ${running.map((s) => s.id).join(', ')} are all in progress; one step at a time: pass <step-id>=<status> for the others`);
    if (problems.length) throw new Error(problems.join('; '));

    if (!f.ticket) f.ticket = ticket;
    if (!f.title) f.title = f.ticket;
    const current = running[0] || f.steps.find((s) => s.id === f.current_step && s.status === 'proven');
    const currentStep = current ? current.id : null;
    if ((f.current_step ?? null) !== currentStep) notes.push(`current_step ${f.current_step ?? 'null'} → ${currentStep ?? 'null'}`);
    f.current_step = currentStep;
    return { text: frontMatter(f, state.extra) + updateBody(state.body, whereWeAre(f), []), notes };
}

/**
 * Keep the step's snapshots of the working tree in step with its status: `base` when it
 * starts, `head` when it is proven. Returns a note for the command's message, or ''.
 */
function trackSnapshots(step, from, to, take) {
    if (to === 'todo') {
        delete step.base;
        delete step.head;
        return '';
    }
    if (to === 'in-progress') {
        delete step.head;
        if (from !== 'todo') return '';
        const tree = take();
        if (tree) step.base = tree;
        else delete step.base;
        return tree ? `start snapshot ${tree.slice(0, 10)}` : `no start snapshot: ${take.why || 'not a git work tree'}`;
    }
    if (to === 'proven' && step.base) {
        const tree = take();
        if (tree) step.head = tree;
        return tree ? `end snapshot ${tree.slice(0, 10)}` : '';
    }
    return '';
}

/** The step's own change, from its snapshots: the lines `diff <step-id>` prints. */
function stepDiff(f, id, root) {
    const step = f.steps.find((s) => s.id === id);
    if (!step) throw new Error(`no step ${id}`);
    if (step.status === 'todo') return [`[skip] step ${id} has not started, so it has no change yet`];
    const fallback = 'its change is the uncommitted work (git status --porcelain, git diff HEAD, and each new file read in full)';
    if (!step.base) return [`[skip] step ${id} has no start snapshot (it started before the flow took them, or outside a git work tree): ${fallback}`];
    if (!exists(root, step.base)) return [`[skip] step ${id}'s start snapshot ${step.base.slice(0, 10)} is no longer in the repository: ${fallback}`];
    const head = step.head && exists(root, step.head) ? step.head : snapshot(root);
    if (!head) return [`[skip] the working tree could not be read through git: ${fallback}`];
    const files = changes(root, step.base, head) || [];
    const until = head === step.head ? 'the gate that approved it' : 'now';
    return [
        `Step ${id} — ${step.title}: ${files.length} file${files.length === 1 ? '' : 's'} changed between its start and ${until}`,
        ...files.map((line) => `  ${line}`),
        `Diff: git diff ${step.base} ${head}`,
        `(two snapshots of the working tree, .specs/ left out: the change is this step's alone, whether or not earlier steps were committed)`,
    ];
}

/** Apply one command. Returns { changed, message, entries } or throws on a rule violation. */
function apply(state, ticketDir, command, args, opts) {
    const f = state.fields;
    const entries = [];
    const take = opts.take || (() => snapshot(opts.root));
    const files = (n) => `${n} file${n === 1 ? '' : 's'}`;
    const some = (list) => list.slice(0, 5).join(', ') + (list.length > 5 ? ', …' : '');
    const need = (value, what) => {
        if (value === undefined || value === '') throw new Error(`missing ${what}`);
        return value;
    };
    switch (command) {
        case 'phase': {
            const to = need(args[0], 'phase');
            if (!PHASES.includes(to)) throw new Error(`unknown phase "${to}" (one of: ${PHASES.join(', ')})`);
            const from = f.phase;
            if (to === from) return { changed: false, message: `phase is already ${to}` };
            const back = PHASES.indexOf(to) < PHASES.indexOf(from) && !(from === 'verify' && to === 'execute');
            if (back && !opts.reason) throw new Error(`moving back from ${from} to ${to} is a regression: pass --reason (and record it in decisions.md)`);
            f.phase = to;
            const note = opts.reason || opts.note;
            entries.push(`${back ? '(regression) ' : ''}${from} → ${to}${note ? `: ${note}` : ''}`);
            return { changed: true, message: `phase ${from} → ${to}`, entries };
        }
        case 'set': {
            const field = need(args[0], 'field');
            if (!(field in SETTABLE)) throw new Error(`"${field}" cannot be set here (settable: ${Object.keys(SETTABLE).join(', ')})`);
            const value = need(args.slice(1).join(' ').trim(), 'value');
            if (SETTABLE[field] && !SETTABLE[field].includes(value)) throw new Error(`${field} must be one of: ${SETTABLE[field].join(', ')}`);
            f[field] = value;
            if (field === 'title') state.body = state.body.replace(/^# .*$/m, () => `# ${f.ticket} — ${value}`);
            return { changed: true, message: `${field} = ${value}`, entries };
        }
        case 'add-step': {
            const id = need(args[0], 'step id');
            const title = need(args.slice(1).join(' ').trim(), 'step title');
            if (!/^\d{2,}$/.test(id)) throw new Error(`step id "${id}" must be two or more digits (01, 02, ...)`);
            if (f.steps.some((s) => s.id === id)) throw new Error(`step ${id} already exists`);
            f.steps.push({ id, title, status: 'todo' });
            f.steps.sort((a, b) => Number(a.id) - Number(b.id));
            entries.push(`step ${id} added: ${title}`);
            return { changed: true, message: `step ${id} added`, entries };
        }
        case 'remove-step': {
            const id = need(args[0], 'step id');
            const step = f.steps.find((s) => s.id === id);
            if (!step) throw new Error(`no step ${id}`);
            if (step.status !== 'todo') throw new Error(`step ${id} is ${step.status}; only a todo step can be removed`);
            if (!opts.reason) throw new Error('removing a step needs --reason');
            f.steps = f.steps.filter((s) => s.id !== id);
            entries.push(`step ${id} removed: ${opts.reason}`);
            return { changed: true, message: `step ${id} removed`, entries };
        }
        case 'step': {
            const id = need(args[0], 'step id');
            const to = need(args[1], 'status');
            if (!STATUSES.includes(to)) throw new Error(`unknown status "${to}" (one of: ${STATUSES.join(', ')})`);
            const step = f.steps.find((s) => s.id === id);
            if (!step) throw new Error(`no step ${id}`);
            const from = step.status;
            if (to === from) return { changed: false, message: `step ${id} is already ${to}` };
            const delta = STATUSES.indexOf(to) - STATUSES.indexOf(from);
            if (delta > 1) throw new Error(`step ${id} moves one status at a time: ${from} → ${STATUSES[STATUSES.indexOf(from) + 1]} next`);
            if (delta < 0 && !opts.reason) throw new Error(`moving step ${id} back from ${from} to ${to} needs --reason`);
            const other = f.steps.find((s) => s.id !== id && s.status === 'in-progress');
            if (to === 'in-progress' && other) throw new Error(`step ${other.id} is in progress; one step at a time`);
            const earlier = f.steps.find((s) => s.id !== id && s.status === 'proven');
            if (to === 'in-progress' && earlier && f.commit !== 'at-end' && !opts.reason) {
                throw new Error(`step ${earlier.id} is proven but not done: commit it and mark it done first, pass --reason to start step ${id} anyway, or commit the whole ticket at the end (set commit at-end)`);
            }
            if (to === 'done' && opts.ifCommitted) {
                const left = uncommitted(opts.root, step);
                if (left === null) throw new Error(`git cannot tell whether step ${id}'s change is committed (the step has no snapshots, or the repository no commit): it is done on the developer's word, without --if-committed`);
                if (left.length) throw new Error(`step ${id} is not committed: ${files(left.length)} of its change ${left.length === 1 ? 'differs' : 'differ'} from the commit checked out (${some(left)})`);
            }
            step.status = to;
            delete step.gate;
            const tree = trackSnapshots(step, from, to, take);
            if (to === 'in-progress') f.current_step = id;
            else if (to === 'done' && f.current_step === id) f.current_step = null;
            else if (to === 'todo' && f.current_step === id) f.current_step = null;
            const synced = syncStepFile(ticketDir, id, to);
            const note = opts.reason || opts.note || (to === 'done' && opts.ifCommitted ? 'its change is in the commit checked out' : '');
            entries.push(`step ${id}: ${from} → ${to}${delta < 0 ? ' (back)' : ''}${note ? `: ${note}` : ''}`);
            const details = [synced ? `${synced.name} Status synced` : '', tree].filter(Boolean).join('; ');
            return { changed: true, message: `step ${id}: ${from} → ${to}${details ? ` (${details})` : ''}`, entries };
        }
        case 'gate': {
            const id = need(args[0], 'step id');
            const what = need(args[1], 'ready, pending or approve');
            if (!['ready', 'pending', 'approve'].includes(what)) throw new Error(`unknown gate command "${what}" (one of: ready, pending, approve)`);
            const step = f.steps.find((s) => s.id === id);
            if (!step) throw new Error(`no step ${id}`);
            if (what === 'pending') {
                if (!step.gate) return { changed: false, message: `step ${id}'s gate is not recorded as ready` };
                delete step.gate;
                entries.push(`step ${id}: its gate waits on more than the approval${opts.note ? `: ${opts.note}` : ''}`);
                return { changed: true, message: `step ${id}: the mark is off; its approval is given at its gate, in the session`, entries };
            }
            if (step.status !== 'in-progress') throw new Error(`step ${id} is ${step.status}: only a step in progress waits at its gate`);
            const inSession = `the step stays open, and its approval is given at its gate, in the session`;
            if (what === 'approve' && !step.gate) throw new Error(`step ${id}'s gate is not recorded as waiting on the approval alone: ${inSession}`);
            const tree = take();
            if (!tree) {
                if (what === 'approve') throw new Error(`the working tree could not be read through git${take.why ? ` (${take.why})` : ''}, so step ${id} cannot be checked against its gate: ${inSession}`);
                return { changed: false, message: `step ${id}'s gate is not recorded: the working tree could not be read through git${take.why ? ` (${take.why})` : ''}, so its approval is given in the session` };
            }
            if (what === 'approve' && tree !== step.gate) {
                const moved = exists(opts.root, step.gate) ? changes(opts.root, step.gate, tree) : null;
                throw new Error(`the code changed since step ${id}'s gate was shown${moved ? ` (${files(moved.length)}: ${some(moved.map((line) => line.split('\t').pop()))})` : ''}: ${inSession}, once what changed is proven and shown`);
            }
            const spec = stepSpec(ticketDir, id);
            const gaps = spec ? proofGaps(fs.readFileSync(spec, 'utf8'), tree) : [];
            if (gaps.length) throw new Error(`step ${id}'s proofs do not stand on the code as it is: ${gaps.join('; ')}. Run them through the runner (--proof all) for the mark; ${inSession}`);
            if (what === 'ready') {
                if (step.gate === tree) return { changed: false, message: `step ${id}'s gate is already recorded on this code` };
                step.gate = tree;
                entries.push(`step ${id}: at its gate, waiting on the approval alone (tree ${tree.slice(0, 10)})`);
                return { changed: true, message: `step ${id}: its gate waits on the approval alone (tree ${tree.slice(0, 10)}); the developer's next /flow:execute gives it while the code stays as it is`, entries };
            }
            // The developer approved, by their next /flow:execute or with a word in the session. Which
            // of the two is the session's to know and the step's Gate to say, so the log claims neither.
            step.status = 'proven';
            delete step.gate;
            if (step.base) step.head = tree;
            entries.push(`step ${id}: in-progress → proven: approved by the developer, on the code its gate showed`);
            let status = 'proven';
            let after = '';
            if (f.commit !== 'at-end') {
                const left = uncommitted(opts.root, step);
                if (left && left.length === 0) {
                    step.status = status = 'done';
                    if (f.current_step === id) f.current_step = null;
                    entries.push(`step ${id}: proven → done: its change is in the commit checked out`);
                    after = ', and done: its change is in the commit checked out';
                } else {
                    after = left
                        ? `; not committed yet: ${files(left.length)} of its change ${left.length === 1 ? 'differs' : 'differ'} from the commit checked out (${some(left)}), so it is done once the developer commits it`
                        : '; git cannot tell whether its change is committed, so it is done on the developer\'s word';
                }
            }
            const synced = syncStepFile(ticketDir, id, status);
            return { changed: true, message: `step ${id}: approved (in-progress → proven)${after}${synced ? ` (${synced.name} Status synced)` : ''}`, entries };
        }
        case 'normalize': {
            const { text, notes } = normalize(state, path.basename(ticketDir), args);
            const synced = f.steps.map((s) => syncStepFile(ticketDir, s.id, s.status)).filter((r) => r && r.changed).map((r) => r.name);
            if (synced.length) notes.push(`Status synced in ${synced.join(', ')}`);
            if (text === state.text && notes.length === 0) return { changed: false, message: 'state.md is already in the current format' };
            entries.push(`state.md rewritten in the current format${notes.length ? `: ${notes.join('; ')}` : ''}`);
            return { changed: true, message: `state.md rewritten in the current format${notes.length ? ` (${notes.join('; ')})` : ''}`, entries };
        }
        case 'log': {
            const text = args.join(' ').trim();
            if (!text) throw new Error('missing log text');
            entries.push(text);
            return { changed: true, message: 'navigation log updated', entries };
        }
        default:
            throw new Error(`unknown command "${command}"`);
    }
}

function parseArgs(argv) {
    const out = { ticket: null, command: null, args: [], root: process.cwd(), reason: '', note: '', json: false, ifCommitted: false };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--root') out.root = argv[++i];
        else if (a === '--reason') out.reason = argv[++i] || '';
        else if (a === '--note') out.note = argv[++i] || '';
        else if (a === '--json') out.json = true;
        else if (a === '--if-committed') out.ifCommitted = true;
        else if (out.ticket === null) out.ticket = a;
        else if (out.command === null) out.command = a;
        else out.args.push(a);
    }
    return out;
}

function usage() {
    console.log('Usage: node state.js <ticket-id> <command> [args] [--root <dir>]');
    console.log('\nCommands:');
    console.log('  show [--json]');
    console.log('  diff <step-id>');
    console.log('  fresh');
    console.log('  phase <phase> [--reason <text>] [--note <text>]');
    console.log('  set <design_involved|route|commit|proof_definition|title> <value>');
    console.log('  add-step <id> <title>');
    console.log('  remove-step <id> --reason <text>');
    console.log('  step <id> <todo|in-progress|proven|done> [--reason <text>] [--note <text>] [--if-committed]');
    console.log('  gate <step-id> <ready|pending|approve>');
    console.log('  log <text>');
    console.log('  normalize [<step-id>=<status>|phase=<phase>|design_involved=<v>|route=<r>|commit=<c>]...');
}

function main() {
    const opts = parseArgs(process.argv.slice(2));
    if (!opts.ticket || !opts.command) {
        usage();
        process.exit(1);
    }
    try {
        opts.ticket = ticketId(opts.ticket, opts.root);
    } catch (err) {
        console.log(`[error] ${err.message}`);
        process.exit(1);
    }
    const ticketDir = path.resolve(opts.root, '.specs', opts.ticket);
    const file = path.join(ticketDir, 'state.md');
    if (!fs.existsSync(file)) {
        console.log(`[error] ${path.join('.specs', opts.ticket, 'state.md')} not found — run /flow:start first`);
        process.exit(1);
    }

    try {
        const state = parseState(fs.readFileSync(file, 'utf8'), { lenient: opts.command === 'normalize' });
        // One snapshot serves the whole command: nothing here changes the tree it reads.
        let tree;
        const take = () => (tree === undefined ? (tree = snapshot(path.resolve(opts.root), { failed: (why) => { take.why = why; } })) : tree);
        if (opts.command === 'show') {
            const nav = navEntries(state.body);
            const now = live(state.fields, take);
            if (opts.json) console.log(JSON.stringify({ ...state.fields, next: nextMove(state.fields, now), navigation: nav }, null, 2));
            else console.log(summary(state.fields, nav, now));
            process.exit(0);
        }
        if (opts.command === 'diff') {
            if (!opts.args[0]) throw new Error('missing step id');
            console.log(stepDiff(state.fields, opts.args[0], path.resolve(opts.root)).join('\n'));
            process.exit(0);
        }
        if (opts.command === 'fresh') {
            console.log(freshness(path.resolve(opts.root), ticketDir, state.fields.steps, stepSpec).join('\n'));
            process.exit(0);
        }
        const result = apply(state, ticketDir, opts.command, opts.args, { ...opts, root: path.resolve(opts.root), take });
        const now = live(state.fields, take);
        if (result.changed) {
            const body = updateBody(state.body, whereWeAre(state.fields, now), result.entries);
            const text = frontMatter(state.fields, state.extra) + body;
            fs.writeFileSync(file, text.replace(/\n/g, state.eol), 'utf8');
        }
        const nav = navEntries(state.body).concat((result.entries || []).map((e) => `${today()} — ${e}`));
        console.log(`[${result.changed ? 'ok' : 'skip'}] ${result.message}\n`);
        console.log(summary(state.fields, nav, now));
        process.exit(0);
    } catch (err) {
        console.log(`[error] ${err.message}`);
        process.exit(1);
    }
}

if (require.main === module) main();

module.exports = { STATUSES, parseState, frontMatter, parseSteps, parseScalar, nextMove, live, apply, updateBody, navEntries, normalize, stepSpec, stepDiff };
