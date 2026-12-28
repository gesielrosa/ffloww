'use strict';

/**
 * The proof commands of a step spec, read where the plan wrote them: its Proof section.
 * run_proof.js runs them by number (--proof <n>), so the command that runs is the one
 * in the spec and never a copy typed into a shell, where quoting can change it.
 *
 * A command is, in the order they appear in the section:
 *   - the inline code span a list item starts with (an item that starts with words is
 *     a note or a proof that is not a command, like a screenshot; so is a sub-item), or
 *   - a line of a fenced code block: a line ending in "\" goes on in the next one (the
 *     two are read as the one line they are), and blank lines and lines that are only a
 *     "#" comment are skipped.
 * Its marks sit beside it, outside the command: in the rest of the list item, in a
 * trailing "#" comment on the fenced line, or in the list item a code block sits under.
 *   red first        the proof also runs before the change, where it has to fail
 *   expect <code>    the exit code that passes, when it is not 0
 */

const { headings } = require('./markdown');

const LIST_ITEM = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/;
const FENCE = /^\s*(`{3,}|~{3,})/;

// The ways a spec names the exit code that passes: "expect 1", "expects exit code 1",
// "--expect 1", "passes on exit code 1", "exit code 1 passes". A count ("expect 12
// tests") or a failure ("fails with exit code 2") is neither.
const COUNTED = 'tests?|suites?|cases?|pass(?:ed|ing)?|fail(?:ed|ing|ures?)?|errors?|warnings?|problems?|lines?|rows?|files?|match(?:es)?|hits?|results?|items?|times?';
const EXPECT = [
    new RegExp(`(?:^|[^\\w-]|--)expect(?:s|ed)?\\b[:=]?\\s+(?:an?\\s+)?(?:exit\\s+(?:code\\s+)?)?(\\d{1,3})\\b(?!\\s+(?:${COUNTED})\\b)`, 'i'),
    /\bpass(?:es|ing)?\s+(?:on|with)\s+(?:an?\s+)?(?:exit\s+(?:code\s+)?)?(\d{1,3})\b/i,
    /\bexit\s+(?:code\s+)?(\d{1,3})\s+(?:passes|is\s+expected|expected)\b/i,
];

/** What the text beside a command says about it: { red, expect }. */
function marks(text) {
    const red = /\bred[ -]first\b/i.test(text);
    let expect = null;
    for (const pattern of EXPECT) {
        const match = text.match(pattern);
        if (match && Number(match[1]) <= 255) {
            // 0 is what a proof passes on anyway.
            expect = Number(match[1]) === 0 ? null : Number(match[1]);
            break;
        }
    }
    return { red, expect };
}

/** The inline code span a list item starts with (after a checkbox, if any) and the text after it, or null. */
function firstCode(text) {
    const open = text.match(/^(?:\[[ xX]\]\s+)?(`+)/);
    if (!open) return null;
    open.index = open[0].length - open[1].length;
    open[0] = open[1];
    const start = open.index + open[0].length;
    const runs = /`+/g;
    runs.lastIndex = start;
    for (let run = runs.exec(text); run; run = runs.exec(text)) {
        if (run[0].length !== open[0].length) continue;
        let code = text.slice(start, run.index);
        if (code.trim() === '') return null;
        // One space of padding on both sides belongs to the span, not to the code.
        if (code.startsWith(' ') && code.endsWith(' ')) code = code.slice(1, -1);
        return { code, rest: text.slice(run.index + run[0].length) };
    }
    return null;
}

/** A shell line split at its trailing comment, quotes respected: { cmd, comment }. */
function splitComment(line) {
    let quote = null;
    for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (quote) {
            if (c === '\\' && quote === '"') i++;
            else if (c === quote) quote = null;
        } else if (c === '\\') i++;
        else if (c === "'" || c === '"') quote = c;
        else if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) return { cmd: line.slice(0, i).trimEnd(), comment: line.slice(i + 1).trim() };
    }
    return { cmd: line.trimEnd(), comment: '' };
}

/** True when a shell line goes on in the next one: it ends in an odd number of backslashes. */
function continues(line) {
    const tail = line.match(/\\+$/);
    return tail !== null && tail[0].length % 2 === 1;
}

/** The lines of a spec's Proof section, heading left out; [] when it has none. */
function proofSection(text) {
    const lines = text.replace(/\r\n/g, '\n').split('\n');
    const all = headings(lines);
    const proof = all.find((h) => h.level === 2 && h.text.toLowerCase() === 'proof');
    if (!proof) return [];
    const next = all.find((h) => h.index > proof.index && h.level <= 2);
    return lines.slice(proof.index + 1, next ? next.index : lines.length);
}

/** The proof commands of a step spec, in order: [{ n, cmd, red, expect }]. */
function proofs(text) {
    const found = [];
    const add = (cmd, beside) => {
        if (cmd.trim() !== '') found.push({ n: found.length + 1, cmd: cmd.trim(), ...marks(beside) });
    };

    let fence = null; // the marker of the code block being read
    let pending = null; // a fenced command that goes on in the next line
    let commented = false; // inside an HTML comment
    let item = null; // the list item being gathered: { text }
    let indent = null; // the indentation of the section's list
    let note = false; // inside a sub-item, which is a note on the command above
    let carried = ''; // the list item a code block sits under, when it holds no command

    const closeItem = () => {
        if (item) {
            const code = firstCode(item.text);
            if (code) add(code.code, code.rest);
        }
        item = null;
    };

    for (const raw of proofSection(text)) {
        if (fence) {
            const marker = raw.match(FENCE);
            if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && raw.trim() === marker[1]) {
                if (pending !== null) add(splitComment(pending).cmd, `${splitComment(pending).comment} ${carried}`);
                pending = null;
                fence = null;
                continue;
            }
            if (pending === null) {
                if (raw.trim() === '' || /^\s*#/.test(raw)) continue;
                pending = raw.trim().replace(/^\$\s+/, ''); // a prompt some write before the command
            } else pending = `${pending.slice(0, -1).trimEnd()} ${raw.trim()}`;
            if (continues(pending)) continue;
            const { cmd, comment } = splitComment(pending);
            add(cmd, `${comment} ${carried}`);
            pending = null;
            continue;
        }

        // Outside a code block, what an HTML comment holds is a note to the writer.
        let line = raw;
        if (commented) {
            const end = line.indexOf('-->');
            if (end === -1) continue;
            line = line.slice(end + 3);
            commented = false;
        }
        line = line.replace(/<!--[\s\S]*?-->/g, '');
        const open = line.indexOf('<!--');
        if (open !== -1) {
            line = line.slice(0, open);
            commented = true;
        }

        const marker = line.match(FENCE);
        if (marker) {
            carried = item && !firstCode(item.text) ? item.text : '';
            closeItem();
            fence = marker[1];
            continue;
        }
        const listed = line.match(LIST_ITEM);
        if (listed) {
            const depth = listed[1].length;
            if (indent === null) indent = depth;
            note = depth > indent + 1;
            if (note) continue;
            closeItem();
            item = { text: listed[2] };
        } else if (line.trim() === '') {
            closeItem();
            note = false;
        } else if (item && !note) item.text += ` ${line.trim()}`;
    }
    closeItem();
    return found;
}

module.exports = { proofs, marks };
