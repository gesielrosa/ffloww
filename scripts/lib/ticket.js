'use strict';

/**
 * The ticket a command names. Trackers write it their own way (AB-1234, AB#1234, #42,
 * acme/labels#42) and developers paste its link, while .specs/ keeps one folder per
 * ticket, named by an id that is safe as a folder and in a shell. So each script takes the
 * ticket through here: every form of the same ticket reaches the same folder, and what
 * the developer gave is kept as its link.
 *
 * No tracker is known by name. A link's id is a whole path segment, or the value of a
 * parameter that names an item, that reads as one: a number, or a key like PAY-42.
 */

const fs = require('node:fs');
const path = require('node:path');

const ID = /^(?:[A-Z][A-Z0-9_]*-)?\d+$/;
// Parameters that name the open item on boards and lists: ?workitem=42, ?selectedIssue=PAY-42.
const ITEM_PARAM = /^(?:workitem|work_item|selectedissue|issue|issuekey|ticket|task|story|id)$/i;

/** The id in a ticket's link, or null: the item a parameter names, else the last segment that is one. */
function idFromLink(link) {
    let url;
    try {
        url = new URL(link);
    } catch {
        return null;
    }
    for (const [name, value] of url.searchParams) if (ITEM_PARAM.test(name) && ID.test(value)) return value;
    return url.pathname.split('/').reverse().find((segment) => ID.test(segment)) || null;
}

/** A ticket as the developer wrote it, as { id, link }: link is '' when they gave the id alone, id null when a link holds none. */
function ticketRef(text) {
    const given = String(text).trim().replace(/^<(.*)>$/, '$1');
    if (/^https?:\/\//i.test(given)) return { id: idFromLink(given), link: given };
    const inProject = given.match(/^[\w.-]+(?:\/[\w.-]+)+#(\d+)$/);
    if (inProject) return { id: inProject[1], link: given };
    const numbered = given.match(/^#(\d+)$/);
    return { id: numbered ? numbered[1] : given, link: '' };
}

/**
 * The ticket id a command works on, from any form of the ticket. A folder an earlier
 * version named exactly as given (#42) stays the ticket's. Throws when there is no id, or
 * when it could not name a folder.
 */
function ticketId(text, root) {
    const given = String(text).trim();
    const names = (value) => value !== '' && !/[\\/]|^\.+$/.test(value);
    if (names(given) && fs.existsSync(path.join(root, '.specs', given))) return given;
    const { id, link } = ticketRef(given);
    if (!id) throw new Error(`no ticket id in ${link}: pass the id, and the link with --link when the ticket is new (init_spec.js <ticket-id> --link "<url>")`);
    if (!names(id)) throw new Error('ticket id must not contain path separators.');
    return id;
}

module.exports = { idFromLink, ticketRef, ticketId };
