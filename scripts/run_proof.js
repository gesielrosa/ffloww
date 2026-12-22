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
 *   node run_proof.js <ticket-id> <step-id|ticket|plan> --cmd "<command>" [--expect <code>] [--red]
 *                     [--label <text>] [--root <dir>] [--tail <n>] [--timeout <seconds>]
 *
 * Examples:
 *   node run_proof.js AB-1234 02 --cmd "pnpm test -- export"
 *   node run_proof.js AB-1234 02 --red --cmd "pnpm test -- export"
 *   node run_proof.js AB-1234 02 --expect 1 --cmd "grep -rn legacyExport src/"
 *   node run_proof.js AB-1234 02 --cmd "npm run lint && npm test" --root /path/to/project --tail 60
 *   node run_proof.js AB-1234 ticket --label "AC 2: exports a CSV" --cmd "pnpm test -- csv"
 *   node run_proof.js AB-1234 plan --label "baseline: lint" --cmd "npm run lint"
 *
 * Exits 0 once the evidence is recorded, whatever the proof's exit code (it prints
 * it); exits 1 only when it cannot run the command or record the evidence.
 */

const fs = require('node:fs');
const path = require('node:path');
const { headings, runHeading } = require('./lib/markdown');
const { redact } = require('./lib/redact');
const { snapshot, head } = require('./lib/snapshot');
const { pickShell, execute } = require('./lib/shell');
const { ticketId } = require('./lib/ticket');

const DEFAULT_TAIL = 40;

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
async function runProof({ ticket, target, cmd, label, root, tail, timeout, expect = null, red = false, shell = pickShell() }) {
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
    const tree = snapshot(path.resolve(root));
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
        `- Duration: ${seconds}s`,
        ...(tree ? [`- Tree: ${inlineCode(tree)}${commit ? ` (HEAD ${inlineCode(commit)})` : ''}`] : []),
        `- Log: ${inlineCode(logRel)} (${plural(lines.length, 'line')})`,
        ...(redacted > 0 ? [`- Redacted: ${plural(redacted, 'secret')}`] : []),
        '',
        ...(excerpt.length === 0
            ? ['No output.']
            : [lines.length > excerpt.length ? `Last ${excerpt.length} lines:` : 'Output:', '', `${fence}text`, ...excerpt, fence]),
    ];
    appendEvidence(found.file, entry);

    return { specFile: found.file, logFile, exit, expected, notes, seconds, tree, treeSeconds, total: lines.length, excerpt, command: shown.text, redacted };
}

function parseArgs(argv) {
    const out = { ticket: null, target: null, cmd: '', label: '', root: process.cwd(), tail: DEFAULT_TAIL, timeout: 0, expect: null, red: false };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === '--cmd') out.cmd = argv[++i] || '';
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
    console.log('Usage: node run_proof.js <ticket-id> <step-id|ticket|plan> --cmd "<command>" [--expect <code>] [--red]');
    console.log('                         [--label <text>] [--root <dir>] [--tail <n>] [--timeout <seconds>]');
    console.log('\nExamples:');
    console.log('  node run_proof.js AB-1234 02 --cmd "pnpm test -- export"');
    console.log('  node run_proof.js AB-1234 02 --red --cmd "pnpm test -- export"            (before the change: it has to fail)');
    console.log('  node run_proof.js AB-1234 02 --expect 1 --cmd "grep -rn legacyExport src/"  (passes on exit code 1)');
    console.log('  node run_proof.js AB-1234 ticket --label "AC 2: exports a CSV" --cmd "pnpm test -- csv"');
    console.log('  node run_proof.js AB-1234 plan --label "baseline: lint" --cmd "npm run lint"');
}

async function main() {
    const args = parseArgs(process.argv.slice(2));

    if (!args.ticket || !args.target || !args.cmd.trim()) {
        usage();
        process.exit(1);
    }
    if (/[\\/]/.test(args.target)) {
        console.log('[error] step id must not contain path separators.');
        process.exit(1);
    }
    try {
        args.ticket = ticketId(args.ticket, args.root);
    } catch (err) {
        console.log(`[error] ${err.message}`);
        process.exit(1);
    }
    if (!Number.isInteger(args.tail) || args.tail < 1 || !Number.isFinite(args.timeout) || args.timeout < 0) {
        console.log('[error] --tail must be a positive integer and --timeout a number of seconds.');
        process.exit(1);
    }
    if (args.expect !== null && !(Number.isInteger(args.expect) && args.expect >= 0 && args.expect <= 255)) {
        console.log('[error] --expect takes the exit code that passes, 0 to 255.');
        process.exit(1);
    }

    let run;
    try {
        run = await runProof(args);
    } catch (err) {
        console.log(`[error] ${err.message}`);
        process.exit(1);
    }

    const root = path.resolve(args.root);
    console.log(`[ok] Evidence recorded in ${path.relative(root, run.specFile)}`);
    console.log(`   Command:   ${run.command}`);
    console.log(`   Exit code: ${run.exit}`);
    if (run.expected) console.log(`   Expected:  ${run.expected.text}`);
    for (const note of run.notes) console.log(`   Note:      ${note.text}${note.hint ? `; ${note.hint}` : ''}`);
    console.log(`   Duration:  ${run.seconds}s`);
    console.log(`   Log:       ${path.relative(root, run.logFile)} (${plural(run.total, 'line')})`);
    if (run.redacted > 0) console.log(`   Redacted:  ${plural(run.redacted, 'secret')}`);
    // Said only when it costs something: the tree is read after every run.
    if (run.treeSeconds >= 2) console.log(`   Tree:      recorded in ${run.treeSeconds.toFixed(1)}s; git reads every untracked file it does not ignore, so ignoring build output keeps this short`);
    console.log(`\n--- last ${run.excerpt.length} lines ---`);
    console.log(run.excerpt.join('\n'));
    // Exit 0 even when the proof failed — the exit code above is the result; grading is the human's.
    process.exit(0);
}

if (require.main === module) main();

module.exports = { runProof };
