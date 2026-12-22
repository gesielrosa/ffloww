'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, project } = require('./helpers');

const skills = fs.readdirSync(path.join(ROOT, 'skills')).filter((name) => fs.existsSync(path.join(ROOT, 'skills', name, 'SKILL.md')));
const agents = fs.readdirSync(path.join(ROOT, 'agents')).map((name) => name.replace(/\.md$/, ''));
const read = (...parts) => fs.readFileSync(path.join(ROOT, ...parts), 'utf8');
const frontMatter = (name) => read('skills', name, 'SKILL.md').match(/^---\n([\s\S]*?)\n---\n/)[1];

// Model-invoked: the assistant reaches these from plain requests. Every other command
// only runs when the developer types it, so no phase can start by itself.
const MODEL_INVOKED = ['context', 'status'];

test('only status and context are model-invoked; every phase is typed by the developer', () => {
    for (const name of skills) {
        const userInvoked = /^disable-model-invocation: true$/m.test(frontMatter(name));
        assert.equal(userInvoked, !MODEL_INVOKED.includes(name), `skills/${name}`);
    }
});

test('/flow:help names every command', () => {
    const help = read('skills', 'help', 'SKILL.md');
    for (const name of skills) assert.match(help, new RegExp(`/flow:${name}\\b`), `/flow:${name} missing from help`);
});

test('the next move only routes to commands that exist', () => {
    const routed = new Set([...read('scripts', 'state.js').matchAll(/'\/flow:([a-z-]+)'/g)].map((m) => m[1]));
    assert.ok(routed.size > 0);
    for (const name of routed) assert.ok(skills.includes(name), `nextMove routes to /flow:${name}, which has no skill`);
});

test('every flow:<agent> a skill dispatches exists', () => {
    for (const name of skills) {
        const named = new Set([...read('skills', name, 'SKILL.md').matchAll(/`flow:([a-z-]+)`/g)].map((m) => m[1]));
        for (const agent of named) assert.ok(agents.includes(agent), `skills/${name} names flow:${agent}, which has no agent`);
    }
});

// Trackers, design tools, code hosts and chats a team may use. An instruction that names
// one sends every other team to it; the contract's "Outside the repository" says how the
// system is settled instead. Examples of values belong in the profile's comments and docs.
const PRODUCTS = /\b(azure|devops|ADO|jira|atlassian|confluence|github|gitlab|bitbucket|Linear|youtrack|asana|trello|clickup|figma|penpot|zeplin|slack|notion)\b|work[ -]items?\b|\bmcp__|\bwit_/gi;
const HOST_FOLDERS = /\.(?:github|gitlab|azuredevops)\//g; // where a pull-request template lives: a path, not a choice

test('no instruction names a product: skills, agents, the contract and a ticket\'s templates', () => {
    const texts = {};
    for (const name of skills) for (const file of fs.readdirSync(path.join(ROOT, 'skills', name)).filter((f) => f.endsWith('.md'))) texts[`skills/${name}/${file}`] = read('skills', name, file);
    for (const name of agents) texts[`agents/${name}.md`] = read('agents', `${name}.md`);
    const { root, dir } = project();
    texts['.specs/CONVENTIONS.md'] = fs.readFileSync(path.join(root, '.specs', 'CONVENTIONS.md'), 'utf8');
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.md'))) texts[`.specs/<ticket-id>/${file}`] = fs.readFileSync(path.join(dir, file), 'utf8');
    for (const [file, text] of Object.entries(texts)) {
        const named = text.replace(HOST_FOLDERS, '').match(PRODUCTS)?.filter((word) => word !== 'linear') || [];
        assert.deepEqual(named, [], `${file} names ${[...new Set(named)].join(', ')}`);
    }
});

test('the plugin starts no server of its own: each developer connects the tools their team uses', () => {
    assert.equal(fs.existsSync(path.join(ROOT, '.mcp.json')), false);
    assert.equal('mcpServers' in JSON.parse(read('.claude-plugin', 'plugin.json')), false);
});
