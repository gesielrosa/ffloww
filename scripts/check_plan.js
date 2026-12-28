#!/usr/bin/env node
'use strict';

/**
 * check_plan.js — What a ticket's plan says that the disk can confirm or deny, for
 * /flow:plan before it presents the plan, and for whoever reviews it.
 *
 * It reads; it never writes. It checks what needs no judgement:
 *   - steps: every step in state.md has a spec and every spec a step; each spec names who
 *     builds it, says what it delivers and what it changes, and holds a proof the runner
 *     can read;
 *   - citations: every `path:line` the plan, the decisions and the specs cite names a
 *     file that exists and a line the file has;
 *   - criteria: every acceptance criterion in understanding.md has a row in the plan's
 *     Criteria and proof table, and every row a level the flow knows, a step that
 *     exists and a proof that step holds by that number (or a gap, with its reason);
 *   - the baseline: the proof commands ran once on the untouched tree.
 *
 * What it cannot read is the rest of a review: whether a cited line says what the plan
 * says it does, whether a proof would fail, what the specs decide without a word.
 *
 * Usage:
 *   node check_plan.js <ticket-id> [--root <dir>] [--json]
 *
 * Exit code 0 when it finds nothing, 1 when it finds something or cannot read the plan.
 */

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { headings, runEntries } = require('./lib/markdown');
const { proofs } = require('./lib/proofs');
const { ticketId } = require('./lib/ticket');
const { parseState } = require('./state');

const EXECUTORS = ['delegate', 'delegate-light', 'inline'];
const LEVELS = ['runtime', 'test', 'construction', 'manual', 'gap'];
// A file name with an extension, optionally under folders, then ":<line>", ":<a>-<b>" or ":<a>,<b>".
const CITATION = /(?<![\w/.@-])((?:[\w@.-]+\/)*[\w@-][\w@.-]*\.[A-Za-z]\w{0,7}):(\d+(?:[-–,]\d+)*)(?![\w.])/g;

/** A text without its HTML comments. */
function uncommented(text) {
    return text.replace(/<!--[\s\S]*?-->/g, '');
}

/** The lines of a level-2 section, heading left out; null when the text has none by that name. */
function section(text, name) {
    const lines = text.replace(/\r\n/g, '\n').split('\n');
    const all = headings(lines);
    const start = all.find((h) => h.level === 2 && h.text.toLowerCase() === name.toLowerCase());
    if (!start) return null;
    const next = all.find((h) => h.index > start.index && h.level <= 2);
    return lines.slice(start.index + 1, next ? next.index : lines.length);
}

/** A text without the named level-2 sections and without the entries the proof runner wrote. */
function without(text, names) {
    let out = text.replace(/\r\n/g, '\n');
    for (const entry of runEntries(out)) out = out.replace(entry, '');
    const lines = out.split('\n');
    const all = headings(lines);
    const drop = new Set();
    for (const h of all.filter((x) => x.level === 2 && names.includes(x.text.toLowerCase()))) {
        const next = all.find((x) => x.index > h.index && x.level <= 2);
        for (let i = h.index; i < (next ? next.index : lines.length); i++) drop.add(i);
    }
    return lines.filter((_, i) => !drop.has(i)).join('\n');
}

/** The value of a "- Name: value" line at the top of a step spec, comments left out and following lines joined. */
function field(text, name) {
    const lines = uncommented(text).split('\n');
    const at = lines.findIndex((line) => line.startsWith(`- ${name}:`));
    if (at === -1) return null;
    const parts = [lines[at].slice(name.length + 3)];
    for (let i = at + 1; i < lines.length && /^\s+\S/.test(lines[i]); i++) parts.push(lines[i]);
    return parts.join(' ').trim();
}

/** Every file of the project, as paths from its root with "/" (git's list where there is one, a walk otherwise). */
function projectFiles(root) {
    const listed = spawnSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (listed.status === 0) return listed.stdout.split('\n').filter(Boolean);
    const files = [];
    const walk = (dir, rel) => {
        if (files.length > 50000) return;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            if (entry.name === 'node_modules' || entry.name === '.git') continue;
            const next = rel ? `${rel}/${entry.name}` : entry.name;
            if (entry.isDirectory()) walk(path.join(dir, entry.name), next);
            else files.push(next);
        }
    };
    walk(root, '');
    return files;
}

/** The citations of a text: [{ file, last }], `last` the highest line cited. */
function citations(text) {
    const found = [];
    for (const match of uncommented(text).matchAll(CITATION)) {
        found.push({ file: match[1], last: Math.max(...match[2].split(/[-–,]/).map(Number)), text: match[0] });
    }
    return found;
}

/** Checks the citations of one record file against the project: the findings, as phrases. */
function checkCitations(text, root, ticketDir, files, lineCounts) {
    const problems = [];
    const seen = new Set();
    const lines = (file) => {
        if (!lineCounts.has(file)) {
            let count = null;
            try {
                const body = fs.readFileSync(file, 'utf8');
                count = body === '' ? 0 : body.replace(/\n$/, '').split('\n').length;
            } catch {
                count = null;
            }
            lineCounts.set(file, count);
        }
        return lineCounts.get(file);
    };
    for (const cite of citations(text)) {
        if (seen.has(cite.text)) continue;
        seen.add(cite.text);
        // The path as written, from the project root or the ticket's folder; else the one file that ends with it.
        let target = [path.resolve(root, cite.file), path.resolve(ticketDir, cite.file)].find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
        if (!target) {
            const matches = files.filter((f) => f === cite.file || f.endsWith(`/${cite.file}`));
            if (matches.length > 1) continue; // a short name several files share: not this script's to settle
            if (matches.length === 1) target = path.resolve(root, matches[0]);
        }
        if (!target) {
            problems.push(`cites \`${cite.text}\`, and the project has no file \`${cite.file}\``);
            continue;
        }
        const count = lines(target);
        if (count !== null && cite.last > count) {
            problems.push(`cites \`${cite.text}\`, and \`${path.relative(root, target).split(path.sep).join('/')}\` has ${count} line${count === 1 ? '' : 's'}`);
        }
    }
    return problems;
}

/** The acceptance criteria of understanding.md: [{ n, text }], `n` the number the item starts with, or null. */
function criteria(text) {
    const lines = section(uncommented(text), 'acceptance criteria');
    if (!lines) return [];
    return lines
        .map((line) => line.match(/^[-*+]\s+\[[ xX]\]\s*(.*)$/))
        .filter((m) => m && m[1].trim() !== '')
        .map((m) => {
            const numbered = m[1].match(/^(?:AC\s*)?(\d+)[.):]?\s+(.*)$/i);
            return numbered ? { n: Number(numbered[1]), text: numbered[2] } : { n: null, text: m[1] };
        });
}

/** The rows of the plan's Criteria and proof table: [{ n, label, criterion, level, step, proof }]. */
function criteriaRows(text) {
    const lines = section(uncommented(text), 'criteria and proof');
    if (!lines) return null;
    const rows = [];
    for (const line of lines) {
        if (!/^\s*\|/.test(line)) continue;
        const cells = line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((cell) => cell.trim());
        if (cells.every((cell) => /^:?-{2,}:?$/.test(cell) || cell === '')) continue;
        if (cells[0] === '#' || /^criterion$/i.test(cells[1] || '')) continue;
        const number = (cells[0] || '').match(/\d+/);
        rows.push({ n: number ? Number(number[0]) : null, label: cells[0] || '', criterion: cells[1] || '', level: (cells[2] || '').toLowerCase(), step: cells[3] || '', proof: cells[4] || '' });
    }
    return rows;
}

/** The proof numbers a table cell names ("proof 2", "proofs 2 (CSV) and 3 (table)"): []. */
function proofNumbers(cell) {
    const plain = cell.replace(/`[^`]*`/g, '').replace(/\([^)]*\)/g, '');
    const named = plain.match(/proofs?\s+((?:\d+\s*(?:,|and|&|e)?\s*)+)/i);
    return named ? (named[1].match(/\d+/g) || []).map(Number) : [];
}

/** The plan's findings for a ticket: { findings: [{ where, text }], counts }. Throws when there is no plan to read. */
function checkPlan(root, ticket) {
    const ticketDir = path.join(root, '.specs', ticket);
    const read = (name) => {
        const file = path.join(ticketDir, name);
        return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    };
    const stateText = read('state.md');
    if (stateText === null) throw new Error(`${path.join('.specs', ticket, 'state.md')} not found — run /flow:start first`);
    const state = parseState(stateText, { lenient: true }).fields;
    const plan = read('plan.md');
    if (plan === null) throw new Error(`${path.join('.specs', ticket, 'plan.md')} not found: there is no plan to check yet`);

    const findings = [];
    const add = (where, text) => findings.push({ where, text });
    const files = projectFiles(root);
    const lineCounts = new Map();

    // --- steps and their specs
    const stepsDir = path.join(ticketDir, 'steps');
    const specNames = fs.existsSync(stepsDir) ? fs.readdirSync(stepsDir).filter((name) => /^\d{2,}(-.*)?\.md$/.test(name)).sort() : [];
    const specs = new Map(); // step id -> { name, text, proofs }
    for (const name of specNames) {
        const id = name.match(/^\d+/)[0];
        if (specs.has(id)) add(`steps/${name}`, `a second spec for step ${id} (beside steps/${specs.get(id).name})`);
        else specs.set(id, { name, text: fs.readFileSync(path.join(stepsDir, name), 'utf8') });
    }
    if (state.steps.length === 0) add('state.md', 'holds no step: the plan is mirrored with `state.js add-step`');
    for (const step of state.steps) {
        if (!specs.has(step.id)) add('state.md', `step ${step.id} — ${step.title} has no spec under steps/`);
    }
    let proofCount = 0;
    for (const [id, spec] of specs) {
        const where = `steps/${spec.name}`;
        if (!state.steps.some((step) => step.id === id)) add(where, `step ${id} is not in state.md`);
        const executor = field(spec.text, 'Executor');
        if (!executor) add(where, 'its Executor line is empty: who builds the step (delegate, delegate-light or inline)');
        else if (!EXECUTORS.includes(executor.split(/[\s(]/)[0])) add(where, `its Executor is "${executor}": one of ${EXECUTORS.join(', ')}`);
        if (!field(spec.text, 'Spec')) add(where, 'its Spec line is empty: what the step delivers');
        const changes = section(uncommented(spec.text), 'changes');
        if (!changes || changes.join('').trim() === '') add(where, 'its Changes section is empty: the files to touch, and the code to follow');
        spec.proofs = proofs(spec.text);
        proofCount += spec.proofs.length;
        const proofText = section(uncommented(spec.text), 'proof');
        if (spec.proofs.length === 0) {
            add(where, proofText && proofText.join('').trim() !== ''
                ? 'its Proof holds no command the runner reads (a numbered list, each item starting with the command in backticks); a proof that is not a command is the developer\'s to check'
                : 'its Proof section is empty');
        }
        for (const problem of checkCitations(without(spec.text, ['proof', 'evidence', 'gate']), root, ticketDir, files, lineCounts)) add(where, problem);
    }

    // --- citations in the plan and the decisions
    for (const problem of checkCitations(without(plan, ['review', 'evidence']), root, ticketDir, files, lineCounts)) add('plan.md', problem);
    const decisions = read('decisions.md');
    if (decisions !== null) for (const problem of checkCitations(decisions, root, ticketDir, files, lineCounts)) add('decisions.md', problem);

    // --- the criteria and their proofs
    const understanding = read('understanding.md');
    const listed = understanding === null ? [] : criteria(understanding);
    const rows = criteriaRows(plan);
    const table = 'plan.md, Criteria and proof';
    if (rows === null) add('plan.md', 'has no Criteria and proof section: one row per acceptance criterion');
    else {
        if (rows.length === 0 && listed.length > 0) add(table, `the table is empty, and understanding.md lists ${listed.length} acceptance criteri${listed.length === 1 ? 'on' : 'a'}`);
        if (rows.length > 0) {
            const numbered = listed.filter((c) => c.n !== null);
            if (numbered.length === listed.length && listed.length > 0) {
                for (const c of numbered) {
                    if (!rows.some((row) => row.n === c.n)) add(table, `criterion ${c.n} of understanding.md has no row ("${c.text.slice(0, 70)}${c.text.length > 70 ? '…' : ''}")`);
                }
            } else if (listed.length > rows.length) {
                add(table, `understanding.md lists ${listed.length} acceptance criteria and the table has ${rows.length} row${rows.length === 1 ? '' : 's'}`);
            }
        }
        for (const row of rows) {
            const name = `row ${row.label || '?'}`;
            const level = row.level.split(/[\s,(:]/)[0];
            if (!level) add(table, `${name} has no level: one of ${LEVELS.join(', ')}`);
            else if (!LEVELS.includes(level)) add(table, `${name} has the level "${row.level}": one of ${LEVELS.join(', ')}`);
            if (level === 'gap') {
                if (row.proof.replace(/[—–-]/g, '').trim() === '' && row.step.replace(/[—–-]/g, '').trim().length < 8) add(table, `${name} is a gap without its reason`);
                continue;
            }
            const ids = [...new Set(row.step.match(/\b\d{2,}\b/g) || [])];
            const numbers = proofNumbers(row.proof);
            const command = /`[^`]+`/.test(row.proof);
            if (row.proof.replace(/[—–-]/g, '').trim() === '') add(table, `${name} names no proof: a step's proof by its number, or the command of a run no step holds`);
            for (const id of ids) if (!specs.has(id)) add(table, `${name} names step ${id}, which has no spec`);
            if (numbers.length > 0 && ids.length === 0) add(table, `${name} names a proof by number and no step that holds it`);
            if (numbers.length > 0 && ids.length === 1 && specs.has(ids[0])) {
                const held = specs.get(ids[0]).proofs.length;
                for (const number of numbers) {
                    if (number < 1 || number > held) add(table, `${name} names proof ${number} of step ${ids[0]}, which holds ${held}`);
                }
            }
            if (numbers.length === 0 && !command && ids.length > 0 && level !== 'manual' && level !== 'construction') {
                add(table, `${name} names step ${ids.join(', ')} and none of its proofs by number`);
            }
        }
    }

    // --- the proof strategy
    if (!state.proof_definition) add('state.md', 'proof_definition is not set: what counts as proof for this ticket');
    const baselines = runEntries(plan).filter((entry) => /^### Run \S+ — baseline:/.test(entry)).length;
    if (proofCount > 0 && baselines === 0) add('plan.md', 'records no baseline run: each kind of proof command, once on the untouched tree (run_proof.js <ticket-id> plan --label "baseline: <what>")');

    return { findings, counts: { steps: state.steps.length, specs: specs.size, criteria: listed.length, rows: rows ? rows.length : 0, proofs: proofCount, baselines } };
}

function main() {
    const argv = process.argv.slice(2);
    const opts = { ticket: null, root: process.cwd(), json: false };
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--root') opts.root = argv[++i];
        else if (argv[i] === '--json') opts.json = true;
        else if (opts.ticket === null) opts.ticket = argv[i];
    }
    if (!opts.ticket) {
        console.log('Usage: node check_plan.js <ticket-id> [--root <dir>] [--json]');
        process.exit(1);
    }
    try {
        const root = path.resolve(opts.root);
        const ticket = ticketId(opts.ticket, root);
        const { findings, counts } = checkPlan(root, ticket);
        if (opts.json) console.log(JSON.stringify({ ticket, counts, findings }, null, 2));
        else {
            const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
            console.log(`Plan check — ${ticket}: ${plural(counts.steps, 'step')}, ${plural(counts.proofs, 'proof command')}, ${plural(counts.criteria, 'criterion', 'criteria')}, ${plural(counts.rows, 'table row')}, ${plural(counts.baselines, 'baseline run')}`);
            for (const finding of findings) console.log(`[finding] ${finding.where}: ${finding.text}`);
            console.log(findings.length
                ? `\n${plural(findings.length, 'finding')}: each one is a fact about the disk, so correct the plan or the record.`
                : '\nNothing found: the specs, the citations and the criteria table agree with the disk.');
            console.log('Not read here: whether a cited line says what the plan says it does, whether a proof would fail, what the specs decide without a word.');
        }
        process.exit(findings.length ? 1 : 0);
    } catch (err) {
        console.log(`[error] ${err.message}`);
        process.exit(1);
    }
}

if (require.main === module) main();

module.exports = { checkPlan, citations, criteria, criteriaRows, proofNumbers };
