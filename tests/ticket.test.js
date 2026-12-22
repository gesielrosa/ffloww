'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { run, project } = require('./helpers');
const { ticketRef, ticketId } = require('../scripts/lib/ticket');

const id = (text) => ticketRef(text).id;

test('an id is kept as the tracker writes it, and loses only its sign', () => {
    for (const same of ['AB-1234', 'AB#1234', 'PAY-42', 'GH-42', '1234567']) assert.deepEqual(ticketRef(same), { id: same, link: '' });
    assert.deepEqual(ticketRef('#42'), { id: '42', link: '' });
    assert.deepEqual(ticketRef('acme/labels#42'), { id: '42', link: 'acme/labels#42' });
    assert.equal(id('group/sub/labels#7'), '7');
});

test('the id is read from a link, whatever tracker it points to', () => {
    const links = {
        'https://github.com/acme/labels/issues/42?ref=inbox#issuecomment-9': '42',
        'https://gitlab.example.com/group/sub/labels/-/issues/42': '42',
        'https://acme.atlassian.net/browse/PAY-42?focusedCommentId=10234': 'PAY-42',
        'https://acme.atlassian.net/jira/software/projects/PAY/boards/12?selectedIssue=PAY-42': 'PAY-42',
        'https://dev.azure.com/acme/Invoices/_workitems/edit/1234567/': '1234567',
        'https://dev.azure.com/acme/Invoices/_boards/board/t/Team/Stories?workitem=1234567': '1234567',
        'https://linear.app/acme/issue/ENG-123/fix-2-things': 'ENG-123',
        'https://tracker.example.com/show_bug.cgi?id=77': '77',
    };
    for (const [link, expected] of Object.entries(links)) assert.deepEqual(ticketRef(link), { id: expected, link }, link);
    assert.equal(id('<https://github.com/acme/labels/issues/42>'), '42');
    assert.equal(id('https://boards.example.com/c/AbCd1234/42-some-title'), null, 'a slug is not an id');
});

test('/flow:start takes a link: the folder is named by the id, and the link is where understand starts', () => {
    const { root } = project();
    const link = 'https://github.com/acme/labels/issues/42?ref=inbox';
    const { code, out } = run('init_spec.js', [link, '--root', root, '--title', 'Kebab-case keys']);
    assert.equal(code, 0);
    assert.match(out, /Next: \/flow:understand 42 /);
    const understanding = fs.readFileSync(path.join(root, '.specs', '42', 'understanding.md'), 'utf8');
    assert.ok(understanding.includes(`- ID: 42\n- Title: Kebab-case keys\n`));
    assert.ok(understanding.includes(`\n- Link: ${link}\n`));
    assert.match(run('init_spec.js', ['#42', '--root', root]).out, /\[skip\] \.specs\/42 already initialized/, 'every form of the ticket reaches the same folder');
    assert.match(run('state.js', [link, 'show', '--root', root]).out, /^42 — Kebab-case keys/);
    assert.match(run('run_proof.js', ['acme/labels#42', 'ticket', '--cmd', 'node -e 0', '--root', root]).out, /\[ok\] Evidence recorded in \.specs\/42\/verification\.md/);
});

test('without a link, the template says where it goes; a link with no id asks for one', () => {
    const { root, dir } = project();
    assert.match(fs.readFileSync(path.join(dir, 'understanding.md'), 'utf8'), /^- Link: <!-- the ticket's link -->$/m);
    const link = 'https://boards.example.com/c/AbCd1234/42-some-title';
    const { code, out } = run('init_spec.js', [link, '--root', root]);
    assert.equal(code, 1);
    assert.match(out, /\[error\] no ticket id in https:\/\/boards\.example\.com.*--link/);
    run('init_spec.js', ['CARD-1', '--link', link, '--root', root]);
    assert.ok(fs.readFileSync(path.join(root, '.specs', 'CARD-1', 'understanding.md'), 'utf8').includes(`\n- Link: ${link}\n`));
});

test('an id never leaves .specs/, and a folder an earlier version named #42 stays the ticket\'s', () => {
    const { root } = project();
    for (const bad of ['a/b', 'a\\b', '..']) assert.throws(() => ticketId(bad, root), /path separators/, bad);
    assert.equal(run('state.js', ['../AB-1', 'show', '--root', root]).code, 1);
    assert.equal(run('run_proof.js', ['AB-1', '../x', '--cmd', 'true', '--root', root]).code, 1);
    assert.equal(ticketId('#42', root), '42');
    fs.mkdirSync(path.join(root, '.specs', '#42'));
    assert.equal(ticketId('#42', root), '#42');
});
