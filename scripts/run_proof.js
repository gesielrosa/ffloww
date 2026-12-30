#!/usr/bin/env node
'use strict';

/**
 * run_proof.js — Run a proof and record its raw evidence for the ffloww dev flow.
 *
 * Inside the TARGET project it:
 *   - runs the proof command from the project root, in bash where there is one (Git
 *     Bash on Windows) and in the platform's shell otherwise (lib/shell.js;
 *     FFLOWW_PROOF_SHELL overrides it);
 *   - saves the full output to .specs/<ticket-id>/evidence/<target>-<timestamp>.log;
 *   - appends an entry to the Evidence section of the target spec — a step's
 *     .specs/<ticket-id>/steps/<step-id>-*.md; for the target `ticket`, the whole-ticket
 *     .specs/<ticket-id>/verification.md (created if missing); for the target `plan`,
 *     the ticket's plan.md, where the baseline runs go — with the exact command, its
 *     exit code, the duration, the log path, and the last lines of output.
 *
 * A step's proof runs by its number: --proof <n> takes the command from the Proof
 * section of the step spec (lib/proofs.js), with the exit code it says passes, so the
 * command that runs is the one the plan wrote and never a copy typed into a shell, where
 * quoting can change it. --proof all runs them in order (with --red, the ones marked
 * "red first"), --list prints them, and the target `ticket` takes a step's proof as
 * --proof <step-id>:<n>. --cmd runs a command given here: a baseline, a whole-ticket
 * run no step holds, a check made for the occasion.
 *
 * What a command prints before a ticket and after it is kept the same way: the plan
 * records a baseline run labelled "before: <what>", and --after <what|all> runs that
 * entry's command again, as recorded, into verification.md as "after: <what>".
 *
 * The evidence is written by this script, not by the assistant, so it cannot be
 * paraphrased or invented. It records the exit code; it never grades the result.
 * Secrets are masked before anything is written (lib/redact.js), since recorded
 * evidence cannot be edited afterwards; the entry says how many were masked.
 *
 * What the proof was expected to do is recorded beside what it did:
 *   --expect <code>  the exit code that passes, when it is not 0 (a search that must
 *                    find nothing: grep exits 1, and 2 or 127 when it could not look);
 *   --red            a run before the change the proof is for, where it has to fail: a
 *                    proof that passes without the change cannot fail on it.
 * The entry also notes what can hide a verdict behind the exit code: a command chained
 * with ";", "||" or a pipe, a command negated with "!", a command the shell did not find.
 * In a git work tree it also records the tree the proof ran on (lib/snapshot.js), so a
 * later reader can tell whether the code changed after it was proven.
 *
 * Usage:
 *   node run_proof.js <ticket-id> <step-id> --proof <n|all> [--red]
 *   node run_proof.js <ticket-id> <step-id> --list
 *   node run_proof.js <ticket-id> ticket --proof <step-id>:<n> [--label <text>]
 *   node run_proof.js <ticket-id> ticket --after <what|all>
 *   node run_proof.js <ticket-id> <step-id|ticket|plan> --cmd "<command>" [--expect <code>] [--red]
 *   every run also takes [--label <text>] [--root <dir>] [--tail <n>] [--timeout <seconds>]
 *
 * Examples:
 *   node run_proof.js AB-1234 02 --list
 *   node run_proof.js AB-1234 02 --red --proof all
 *   node run_proof.js AB-1234 02 --proof all
 *   node run_proof.js AB-1234 02 --proof 2
 *   node run_proof.js AB-1234 ticket --label "AC 2: exports a CSV" --proof 02:1
 *   node run_proof.js AB-1234 ticket --label "guard: the whole suite" --cmd "pnpm test"
 *   node run_proof.js AB-1234 02 --expect 1 --cmd "grep -rn legacyExport src/"
 *   node run_proof.js AB-1234 plan --label "baseline: lint" --cmd "npm run lint"
 *   node run_proof.js AB-1234 plan --label "before: the overdue list" --cmd "node bin/shed.js report overdue"
 *   node run_proof.js AB-1234 ticket --after all
 *
 * Exits 0 once the evidence is recorded, whatever the proof's exit code (it prints
 * it); exits 1 only when it cannot run the command or record the evidence.
 */

const fs = require('node:fs');
const path = require('node:path');
const { headings, runHeading, runEntries } = require('./lib/markdown');
const { redact } = require('./lib/redact');
const { snapshot, head } = require('./lib/snapshot');
const { pickShell, execute } = require('./lib/shell');
const { ticketId } = require('./lib/ticket');
const { proofs } = require('./lib/proofs');

const DEFAULT_TAIL = 40;
// Lines shown on the console for each proof when several run in one call.
const SEVERAL_TAIL = 12;

/** UTC timestamp for the evidence entry, e.g. 2026-10-23T18:42:10Z. */
function isoStamp(date) {
    return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/** UTC timestamp for file names, e.g. 20261023-184210. */
function fileStamp(date) {
    return isoStamp(date).replace(/[-:]/g, '').replace('T', '-').replace('Z', '');
}

/** Remove ANSI escape sequences (colors, cursor moves) that test runners emit. */
function stripAnsi(text) {
    return text.replace(/\u001b\[[0-9;?]*[ -\/]*[@-~]/g, '');
}

/** Split output into display lines; a carriage return keeps only what the terminal shows. */
function displayLines(text) {
    const lines = stripAnsi(text).split(/\r?\n/).map((line) => line.slice(line.lastIndexOf('\r') + 1));
    if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
    return lines;
}

/** "1 line", "3 lines". */
function plural(n, word) {
    return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** Longest run of a character in a string. */
function longestRun(text, char) {
    let best = 0;
    let current = 0;
    for (const c of text) {
        current = c === char ? current + 1 : 0;
        if (current > best) best = current;
    }
    return best;
}

/** Wrap text in inline code, safe when it contains backticks. */
function inlineCode(text) {
    const ticks = '`'.repeat(longestRun(text, '`') + 1);
    const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : '';
    return `${ticks}${pad}${text}${pad}${ticks}`;
}

/** A code fence longer than any backtick run inside the block. */
function fenceFor(text) {
    return '`'.repeat(Math.max(3, longestRun(text, '`') + 1));
}

/**
 * The shell operators, outside quotes, that leave the exit code to the command's last
 * part: ";", "||" and a pipe. ("&&" fails when any part fails, so it keeps the verdict.)
 */
function maskingOperators(cmd) {
    const found = new Set();
    let quote = null;
    for (let i = 0; i < cmd.length; i++) {
        const c = cmd[i];
        if (quote) {
            if (c === '\\' && quote === '"') i++;
            else if (c === quote) quote = null;
        } else if (c === '\\') i++;
        else if (c === "'" || c === '"') quote = c;
        else if (c === ';') found.add(';');
        else if (c === '|' && cmd[i + 1] === '|') {
            found.add('||');
            i++;
        } else if (c === '|') found.add('|');
    }
    return [...found];
}

/** True when a "!" negates a command: at the start, or right after "&&", "||", ";", "|" or "(". */
function negated(cmd) {
    // Quoted text cannot hold the operator, so it is blanked before looking.
    const bare = cmd.replace(/\\./g, '__').replace(/'[^']*'|"[^"]*"/g, (quoted) => '_'.repeat(quoted.length));
    return /(?:^|&&|\|\||;|\||\()\s*!\s/.test(bare);
}

// What a shell prints when it does not find a command.
const NOT_FOUND = [
    /(?:^|:\s)command not found(?::\s.+)?$/i, // bash, zsh, sh
    /^\S*sh:\s(?:(?:line\s)?\d+:\s)?.+:\snot found$/, // dash, ash
    /is not recognized as an internal or external command/i, // cmd.exe
    /is not recognized as the name of a cmdlet/i, // PowerShell
];

/** The first output line that says the shell did not find a command, or null. */
function notFoundLine(lines) {
    const line = lines.find((l) => NOT_FOUND.some((pattern) => pattern.test(l.trim())));
    return line ? line.trim().slice(0, 160) : null;
}

/**
 * What the run was expected to do, against what it did: { text, met }. A proof passes
 * on exit code `expect` (0 unless given); a red run, made before the change, has to
 * end on any other code.
 */
function expectation({ expect, red }, status) {
    if (expect === null && !red) return null;
    const pass = expect === null ? 0 : expect;
    if (red) {
        const met = status !== null && status !== pass;
        const what = pass === 0 ? 'a non-zero exit code' : `an exit code other than ${pass}`;
        return { met, text: `${what}, before the change (${met ? 'met' : 'not met'})` };
    }
    const met = status === pass;
    return { met, text: `exit code ${pass} (${met ? 'met' : 'not met'})` };
}

/** Find the step spec for a step id: steps/<id>-<slug>.md (or steps/<id>.md). */
function findStepFile(stepsDir, stepId) {
    if (!fs.existsSync(stepsDir)) return { error: `no steps/ folder in ${stepsDir}` };
    const matches = fs.readdirSync(stepsDir).filter((name) => name === `${stepId}.md` || (name.startsWith(`${stepId}-`) && name.endsWith('.md')));
    if (matches.length === 0) return { error: `no step spec matching ${stepId}-*.md in ${stepsDir}` };
    if (matches.length > 1) return { error: `more than one step spec matches ${stepId}: ${matches.join(', ')}` };
    return { file: path.join(stepsDir, matches[0]) };
}

/** The whole-ticket verification note, created on first use. */
function ensureVerification(ticketDir, ticket) {
    const file = path.join(ticketDir, 'verification.md');
    if (!fs.existsSync(file)) {
        const content = [
            `# Verification — ${ticket}`,
            '',
            '> Whole-ticket check against the acceptance criteria (/flow:verify). One evidence',
            '> entry per acceptance criterion, recorded by the proof runner; the human decision',
            '> goes in Gate.',
            '',
            '## Evidence',
            '',
            '## Gate',
            '',
            '<!-- Human decision: approved / changes requested / regress. Who + when. -->',
            '',
        ].join('\n');
        fs.writeFileSync(file, content, 'utf8');
    }
    return { file };
}

/** The ticket's plan.md, where the baseline runs of the proof commands are recorded. */
function planFile(ticketDir) {
    const file = path.join(ticketDir, 'plan.md');
    return fs.existsSync(file) ? { file } : { error: `no plan.md in ${ticketDir}` };
}

/** Create a new log file with its header; never overwrites an earlier run's log. */
function createLog(dir, base, header) {
    for (let n = 1; ; n++) {
        const file = path.join(dir, n === 1 ? `${base}.log` : `${base}-${n}.log`);
        try {
            fs.writeFileSync(file, header, { encoding: 'utf8', flag: 'wx' });
            return file;
        } catch (err) {
            if (err.code !== 'EEXIST') throw err;
        }
    }
}

/** Insert an entry at the end of the spec's Evidence section (created if missing). */
function appendEvidence(specFile, entryLines) {
    const content = fs.readFileSync(specFile, 'utf8');
    const eol = content.includes('\r\n') ? '\r\n' : '\n';
    const lines = content.split(/\r?\n/);
    const all = headings(lines);
    const evidence = all.find((h) => h.level === 2 && h.text.toLowerCase() === 'evidence');

    if (!evidence) {
        while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
        const out = [...lines, '', '## Evidence', '', ...entryLines, ''];
        fs.writeFileSync(specFile, out.join(eol), 'utf8');
        return;
    }

    const next = all.find((h) => h.index > evidence.index && h.level <= 2);
    const end = next ? next.index : lines.length;
    let insertAt = end;
    while (insertAt - 1 > evidence.index && lines[insertAt - 1].trim() === '') insertAt--;

    const after = lines.slice(insertAt);
    const spacer = after.length > 0 && after[0].trim() !== '' ? [''] : [];
    const out = [...lines.slice(0, insertAt), '', ...entryLines, ...spacer, ...after];
    fs.writeFileSync(specFile, out.join(eol), 'utf8');
}

/** Run the proof, save the log, append the evidence entry. Resolves to the run summary. */
async function runProof({ ticket, target, cmd, label, root, tail, timeout, expect = null, red = false, shell = pickShell(), source = null }) {
    const ticketDir = path.resolve(root, '.specs', ticket);
    if (!fs.existsSync(ticketDir)) throw new Error(`${path.join('.specs', ticket)} not found — run /flow:start first`);

    let found;
    if (target === 'ticket') found = ensureVerification(ticketDir, ticket);
    else if (target === 'plan') found = planFile(ticketDir);
    else found = findStepFile(path.join(ticketDir, 'steps'), target);
    if (found.error) throw new Error(found.error);
    if (red) label = `red: before the change${label ? ` — ${label}` : ''}`;

    const started = new Date();
    const evidenceDir = path.join(ticketDir, 'evidence');
    fs.mkdirSync(evidenceDir, { recursive: true });

    const shown = redact(cmd);
    const header = [
        '# ffloww proof run',
        `# ticket: ${ticket}`,
        `# target: ${target}`,
        `# command: ${shown.text}`,
        `# cwd: ${path.resolve(root)}`,
        `# shell: ${shell.name}`,
        `# started: ${isoStamp(started)}`,
        '',
    ].join('\n') + '\n';
    const logFile = createLog(evidenceDir, `${target}-${fileStamp(started)}`, header);

    const result = await execute(cmd, { cwd: path.resolve(root), logFile, timeout, shell });
    const finished = new Date();
    const seconds = ((finished - started) / 1000).toFixed(1);
    // The working tree as the run left it, .specs/ and ignored files aside: what this evidence is about.
    let refused = null;
    const tree = snapshot(path.resolve(root), { failed: (why) => { refused = redact(why).text; } });
    const treeSeconds = (new Date() - finished) / 1000;
    const commit = tree ? head(path.resolve(root)) : null;

    const masked = redact(fs.readFileSync(logFile).subarray(Buffer.byteLength(header, 'utf8')).toString('utf8'));
    if (masked.count > 0) fs.writeFileSync(logFile, header + masked.text, 'utf8');
    const output = masked.text;
    const redacted = shown.count + masked.count;
    const lines = displayLines(output);
    const excerpt = lines.slice(-tail);

    let exit;
    if (result.error && result.error.code === 'ETIMEDOUT') exit = `none (killed after the ${timeout}s timeout)`;
    else if (result.error) exit = `none (failed to start: ${result.error.message})`;
    else if (result.status === null) exit = `none (killed by ${result.signal})`;
    else exit = String(result.status);

    fs.appendFileSync(logFile, `\n# finished: ${isoStamp(finished)}\n# exit code: ${exit}\n`, 'utf8');

    const logRel = path.relative(ticketDir, logFile).split(path.sep).join('/');
    const status = result.error ? null : result.status;
    const expected = expectation({ expect, red }, status);
    // Each note is a way the exit code may not carry the verdict; `hint` is said on the console only.
    const notes = [];
    const operators = maskingOperators(cmd);
    if (operators.length > 0) {
        notes.push({ text: `the exit code is the last part's (the command chains with ${operators.map((o) => `"${o}"`).join(', ')})`, hint: 'write the proof so its exit code is the verdict' });
    }
    if (negated(cmd)) {
        notes.push({ text: 'the command is negated with "!", so it also passes when the command cannot run or reads nothing', hint: 'run the plain command with --expect <code>' });
    }
    // A plain command that exits 0 ran; anywhere else, the output may show one that did not.
    const hidden = status !== 0 || notes.length > 0 || expected !== null;
    const missing = hidden ? notFoundLine(lines) : null;
    if (status === 127 || status === 126 || missing) {
        const why = status === 127 ? 'exit code 127 means the shell did not find a command'
            : status === 126 ? 'exit code 126 means the shell could not run a command'
                : 'the output shows a command the shell did not find';
        notes.push({ text: `${why}${missing ? ` (${JSON.stringify(missing)})` : ''}, so the proof may not have run` });
    }
    if (expected && !expected.met) {
        notes.push({ text: red ? 'the proof already passes without the change, so it cannot fail on it' : 'the exit code is not the expected one' });
    }
    const excerptText = excerpt.join('\n');
    const fence = fenceFor(excerptText);
    const entry = [
        `### ${runHeading(isoStamp(started), label)}`,
        '',
        `- Command: ${inlineCode(shown.text)}`,
        `- Exit code: ${exit}`,
        ...(expected ? [`- Expected: ${expected.text}`] : []),
        ...notes.map((note) => `- Note: ${note.text}`),
        // Where the command came from, when it was not typed for this run. It follows the
        // result, so a reader of "Command" then "Exit code" finds them as before.
        ...(source ? [`- Proof: ${source.n}, from ${source.spec}`] : []),
        `- Duration: ${seconds}s`,
        ...(tree ? [`- Tree: ${inlineCode(tree)}${commit ? ` (HEAD ${inlineCode(commit)})` : ''}`] : []),
        ...(refused ? [`- Tree: not recorded (${refused})`] : []),
        `- Log: ${inlineCode(logRel)} (${plural(lines.length, 'line')})`,
        ...(redacted > 0 ? [`- Redacted: ${plural(redacted, 'secret')}`] : []),
        '',
        ...(excerpt.length === 0
            ? ['No output.']
            : [lines.length > excerpt.length ? `Last ${excerpt.length} lines:` : 'Output:', '', `${fence}text`, ...excerpt, fence]),
    ];
    appendEvidence(found.file, entry);

    return { specFile: found.file, logFile, exit, expected, notes, seconds, tree, refused, treeSeconds, total: lines.length, excerpt, command: shown.text, redacted, source };
}

/**
 * The proofs a --proof value names: { spec, list }, where spec is the step spec's path
 * inside the ticket folder and list the proofs to run. Throws with the reason when the
 * value names none.
 */
function selectProofs({ ticket, target, proof, root, red }) {
    const ticketDir = path.resolve(root, '.specs', ticket);
    if (!fs.existsSync(ticketDir)) throw new Error(`${path.join('.specs', ticket)} not found — run /flow:start first`);
    if (target === 'plan') throw new Error('the plan has no Proof section: a baseline runs with --cmd');

    const parts = String(proof).split(':');
    if (parts.length > 2 || parts.some((part) => part.trim() === '')) throw new Error('--proof takes a number, "all", or <step-id>:<n> for the target ticket');
    const [step, which] = parts.length === 2 ? parts : [target, parts[0]];
    if (target === 'ticket' && parts.length === 1) throw new Error('for the target ticket, name the step too: --proof <step-id>:<n>');
    if (target !== 'ticket' && step !== target) throw new Error(`step ${target} runs its own proofs: --proof <n> (a whole-ticket entry takes --proof ${step}:${which} with the target ticket)`);
    if (/[\\/]/.test(step)) throw new Error('step id must not contain path separators');

    const found = findStepFile(path.join(ticketDir, 'steps'), step);
    if (found.error) throw new Error(found.error);
    const spec = path.relative(ticketDir, found.file).split(path.sep).join('/');
    const all = proofs(fs.readFileSync(found.file, 'utf8'));
    if (all.length === 0) {
        throw new Error(`no command in the Proof section of ${spec}: a proof is a list item that starts with its command in backticks, or a line of a code block (--cmd runs one given here)`);
    }

    if (which === 'all') {
        if (target === 'ticket') throw new Error(`a whole-ticket entry is one proof: --proof ${step}:<n> (1 to ${all.length})`);
        const list = red ? all.filter((p) => p.red) : all;
        if (list.length === 0) throw new Error(`no proof of ${spec} is marked "red first"`);
        return { spec, list };
    }
    const n = Number(which);
    if (!Number.isInteger(n) || n < 1 || n > all.length) throw new Error(`${spec} has ${plural(all.length, 'proof')}: --proof takes 1 to ${all.length}, or all`);
    return { spec, list: [all[n - 1]] };
}

/** The text an entry's "- Command:" line holds, undoing inlineCode(); null when it has none. */
function recordedCommand(entry) {
    const line = entry.split('\n').find((l) => l.startsWith('- Command: '));
    const span = line && line.slice('- Command: '.length).match(/^(`+)([\s\S]*)\1$/);
    if (!span) return null;
    const code = span[2];
    return /^ `|` $/.test(code) ? code.slice(1, -1) : code;
}

/**
 * The "before: <what>" runs the plan recorded, for --after: [{ what, cmd }]. `which` is
 * one of their names, or "all". Throws with the reason when there is none to run.
 */
function selectBefore({ ticket, which, root }) {
    const ticketDir = path.resolve(root, '.specs', ticket);
    if (!fs.existsSync(ticketDir)) throw new Error(`${path.join('.specs', ticket)} not found — run /flow:start first`);
    const plan = planFile(ticketDir);
    if (plan.error) throw new Error(plan.error);
    // The last run of each name stands: a baseline taken again replaces the earlier one.
    const byName = new Map();
    for (const entry of runEntries(fs.readFileSync(plan.file, 'utf8'))) {
        const heading = entry.split('\n')[0].match(/^### Run \S+Z — before: (.+)$/);
        if (heading) byName.set(heading[1].trim().toLowerCase(), { what: heading[1].trim(), entry });
    }
    if (byName.size === 0) throw new Error('plan.md holds no run labelled "before: <what>": the plan records one with --label "before: <what>" on the untouched tree');
    const wanted = String(which).trim().toLowerCase();
    const chosen = wanted === 'all' ? [...byName.values()] : [byName.get(wanted)].filter(Boolean);
    if (chosen.length === 0) throw new Error(`plan.md holds no run labelled "before: ${which}"; it holds: ${[...byName.values()].map((b) => `"${b.what}"`).join(', ')}`);
    return chosen.map(({ what, entry }) => {
        const cmd = recordedCommand(entry);
        if (cmd === null) throw new Error(`the "before: ${what}" run in plan.md has no command to run again`);
        if (/^- Redacted: /m.test(entry) && /\[REDACTED/.test(cmd)) throw new Error(`the "before: ${what}" run had a secret masked in its command, so it cannot run again from the record: run it with --cmd and --label "after: ${what}"`);
        return { what, cmd };
    });
}

/** One line for a proof in a listing: its number, its command and its marks. */
function listed(proof) {
    const marked = [...(proof.red ? ['red first'] : []), ...(proof.expect !== null ? [`expect ${proof.expect}`] : [])];
    return `  ${proof.n}. ${proof.cmd.split('\n').join('\n     ')}${marked.length ? `   [${marked.join(', ')}]` : ''}`;
}

function parseArgs(argv) {
    const out = { ticket: null, target: null, cmd: '', proof: null, after: null, list: false, label: '', root: process.cwd(), tail: DEFAULT_TAIL, timeout: 0, expect: null, red: false };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--cmd') out.cmd = argv[++i] || '';
        else if (a === '--proof') out.proof = argv[++i] || '';
        else if (a === '--after') out.after = argv[++i] || '';
        else if (a === '--list') out.list = true;
        else if (a === '--label') out.label = argv[++i] || '';
        else if (a === '--expect') out.expect = Number(argv[++i]);
        else if (a === '--red') out.red = true;
        else if (a === '--root') out.root = argv[++i];
        else if (a === '--tail') out.tail = Number(argv[++i]);
        else if (a === '--timeout') out.timeout = Number(argv[++i]);
        else if (!a.startsWith('--') && out.ticket === null) out.ticket = a;
        else if (!a.startsWith('--') && out.target === null) out.target = a;
    }
    return out;
}

function usage() {
    console.log('Usage: node run_proof.js <ticket-id> <step-id> --proof <n|all> [--red]     a proof of the step, by its number in the spec');
    console.log('       node run_proof.js <ticket-id> <step-id> --list                      the step\'s proofs, numbered');
    console.log('       node run_proof.js <ticket-id> ticket --proof <step-id>:<n>          a step\'s proof, as a whole-ticket entry');
    console.log('       node run_proof.js <ticket-id> ticket --after <what|all>             the command of the plan\'s "before: <what>" run, again');
    console.log('       node run_proof.js <ticket-id> <step-id|ticket|plan> --cmd "<command>" [--expect <code>] [--red]');
    console.log('       every run also takes [--label <text>] [--root <dir>] [--tail <n>] [--timeout <seconds>]');
    console.log('\nExamples:');
    console.log('  node run_proof.js AB-1234 02 --red --proof all                            (before the change: the proofs marked "red first" have to fail)');
    console.log('  node run_proof.js AB-1234 02 --proof all');
    console.log('  node run_proof.js AB-1234 ticket --label "AC 2: exports a CSV" --proof 02:1');
    console.log('  node run_proof.js AB-1234 02 --expect 1 --cmd "grep -rn legacyExport src/"  (passes on exit code 1)');
    console.log('  node run_proof.js AB-1234 plan --label "baseline: lint" --cmd "npm run lint"');
}

/** Print one run's summary; `tail` limits the output lines shown here, not the ones recorded. */
function report(run, root, tail) {
    console.log(`[ok] Evidence recorded in ${path.relative(root, run.specFile)}`);
    console.log(`   Command:   ${run.command}`);
    console.log(`   Exit code: ${run.exit}`);
    if (run.expected) console.log(`   Expected:  ${run.expected.text}`);
    for (const note of run.notes) console.log(`   Note:      ${note.text}${note.hint ? `; ${note.hint}` : ''}`);
    if (run.source) console.log(`   Proof:     ${run.source.n}, from ${run.source.spec}`);
    console.log(`   Duration:  ${run.seconds}s`);
    console.log(`   Log:       ${path.relative(root, run.logFile)} (${plural(run.total, 'line')})`);
    if (run.redacted > 0) console.log(`   Redacted:  ${plural(run.redacted, 'secret')}`);
    if (run.refused) console.log(`   Tree:      not recorded (${run.refused}); nothing ties this run to the code, so run the proof again before its gate`);
    // Said only when it costs something: the tree is read after every run.
    if (run.treeSeconds >= 2) console.log(`   Tree:      recorded in ${run.treeSeconds.toFixed(1)}s; git reads every untracked file it does not ignore, so ignoring build output keeps this short`);
    const shown = run.excerpt.slice(-tail);
    console.log(`\n--- last ${shown.length} lines ---`);
    console.log(shown.join('\n'));
}

function fail(message) {
    console.log(`[error] ${message}`);
    process.exit(1);
}

async function main() {
    const args = parseArgs(process.argv.slice(2));
    const byNumber = args.proof !== null;
    const again = args.after !== null;

    if (!args.ticket || !args.target || (!args.list && !byNumber && !again && !args.cmd.trim())) {
        usage();
        process.exit(1);
    }
    if (/[\\/]/.test(args.target)) fail('step id must not contain path separators.');
    if (byNumber && args.cmd.trim()) fail('--proof takes the command from the step spec and --cmd gives one here: use one of them.');
    if (again && (byNumber || args.cmd.trim() || args.red)) fail('--after takes the command from the plan\'s "before:" run: it goes with no --proof, --cmd or --red.');
    if (again && args.target !== 'ticket') fail('--after records in verification.md: its target is ticket.');
    try {
        args.ticket = ticketId(args.ticket, args.root);
    } catch (err) {
        fail(err.message);
    }
    if (!Number.isInteger(args.tail) || args.tail < 1 || !Number.isFinite(args.timeout) || args.timeout < 0) {
        fail('--tail must be a positive integer and --timeout a number of seconds.');
    }
    if (args.expect !== null && !(Number.isInteger(args.expect) && args.expect >= 0 && args.expect <= 255)) {
        fail('--expect takes the exit code that passes, 0 to 255.');
    }
    const root = path.resolve(args.root);

    if (args.list) {
        if (args.target === 'ticket' || args.target === 'plan') fail('--list takes a step id: it prints that step\'s proofs.');
        try {
            const { spec, list } = selectProofs({ ...args, proof: 'all', red: false });
            console.log(`Proofs of ${spec}, run by number (--proof <n>, or --proof all):`);
            for (const proof of list) console.log(listed(proof));
        } catch (err) {
            fail(err.message);
        }
        process.exit(0);
    }

    // One run for --cmd; one per proof for --proof and per "before:" run for --after,
    // each recorded as its own entry.
    let jobs;
    try {
        if (again) {
            jobs = selectBefore({ ...args, which: args.after }).map(({ what, cmd }) => ({ cmd, expect: args.expect, source: null, label: `after: ${what}` }));
        } else if (byNumber) {
            const { spec, list } = selectProofs(args);
            jobs = list.map((proof) => ({ cmd: proof.cmd, expect: args.expect !== null ? args.expect : proof.expect, source: { n: proof.n, spec } }));
        } else jobs = [{ cmd: args.cmd, expect: args.expect, source: null }];
    } catch (err) {
        fail(err.message);
    }

    const runs = [];
    for (const job of jobs) {
        try {
            const run = await runProof({ ...args, ...job });
            if (runs.length > 0) console.log('');
            report(run, root, jobs.length > 1 ? Math.min(args.tail, SEVERAL_TAIL) : args.tail);
            runs.push(run);
        } catch (err) {
            fail(err.message);
        }
    }
    if (runs.length > 1 && !again) {
        console.log(`\n--- ${runs.length} proofs of ${runs[0].source.spec} recorded${args.red ? ', before the change' : ''} ---`);
        for (const run of runs) {
            const extra = [...(run.expected ? [`expected ${run.expected.text}`] : []), ...(run.notes.length ? [plural(run.notes.length, 'note')] : [])];
            console.log(`   ${run.source.n}: exit code ${run.exit}${extra.length ? ` — ${extra.join('; ')}` : ''}`);
        }
    }
    if (again) console.log(`\n--- ${plural(runs.length, 'run')} recorded as "after: …" in verification.md; the plan holds each one's "before: …" ---`);
    // Exit 0 even when a proof failed — the exit code above is the result; grading is the human's.
    process.exit(0);
}

if (require.main === module) main();

module.exports = { runProof, selectProofs };
