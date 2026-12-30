'use strict';

/**
 * What can be checked about a step's gate, for `state.js <ticket-id> gate`.
 *
 * A gate that waits on the developer's approval alone can be approved by their next
 * /flow:execute, in a session that never showed it. Two parts of "alone" are facts on
 * disk, and this reads them: each proof the step's spec holds last passed on a given
 * tree, and the step's change is in the commit checked out. The rest (the review, its
 * findings, a question still open) is the session's to say.
 *
 * It only reads.
 */

const { runEntries } = require('./markdown');
const { proofs } = require('./proofs');
const { names } = require('./snapshot');

/** The runs the proof runner recorded by number in a step spec, oldest first; red runs left out. */
function numberedRuns(text) {
    return runEntries(text).map((entry) => {
        const lines = entry.split('\n');
        const heading = lines[0].match(/^### Run (\S+Z)(?: — (.*))?$/);
        const field = (name) => (lines.find((line) => line.startsWith(`- ${name}: `)) || '').slice(name.length + 4);
        const number = field('Proof').match(/^(\d+),/);
        const tree = field('Tree').match(/`([0-9a-f]{40,64})`/);
        const expected = field('Expected');
        return {
            n: number ? Number(number[1]) : null,
            time: heading ? heading[1] : '',
            red: Boolean(heading && heading[2] && heading[2].startsWith('red: ')),
            // The runner writes what a proof was expected to do when that is not exit code 0.
            passed: expected ? /\(met\)\s*$/.test(expected) : field('Exit code').trim() === '0',
            tree: tree ? tree[1] : null,
        };
    }).filter((run) => run.n !== null && !run.red);
}

/**
 * Why the proofs of a step spec do not stand on `tree`: one phrase per proof, [] when
 * the last run of each passed on it. A spec whose Proof holds no command (a screenshot)
 * has nothing to check here.
 */
function proofGaps(text, tree) {
    const runs = numberedRuns(text);
    return proofs(text).map((proof) => {
        const last = runs.filter((run) => run.n === proof.n).pop();
        if (!last) return `proof ${proof.n} has no run`;
        if (!last.passed) return `proof ${proof.n} did not pass in its last run (${last.time})`;
        if (!last.tree) return `proof ${proof.n} recorded no code in its last run (${last.time})`;
        if (last.tree !== tree) return `proof ${proof.n} last ran on other code than the code here now (${last.time})`;
        return null;
    }).filter(Boolean);
}

/**
 * The files of a step's change that the commit checked out does not hold as the step's
 * gate approved them: [] when its change is committed, null when git cannot tell (a step
 * without both snapshots, or a repository without a commit).
 */
function uncommitted(root, step) {
    if (!step.base || !step.head) return null;
    const own = names(root, step.base, step.head);
    const ahead = names(root, 'HEAD', step.head);
    if (own === null || ahead === null) return null;
    const differs = new Set(ahead);
    return own.filter((file) => differs.has(file));
}

module.exports = { proofGaps, uncommitted, numberedRuns };
