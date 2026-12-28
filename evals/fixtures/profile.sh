#!/usr/bin/env bash
# Settings of the project profile (.specs/PROJECT.md), for the eval scaffolds. Source it,
# then call its function from the fixture project's root:
#
#   profile_set "<name>" "<value>"   write a setting as a developer would: the line
#                                    "- <name>: <value>", replacing the one the profile
#                                    holds, or added at its end.
#
# The cases about one behavior of /flow:plan switch the plan's cold reading off
# (`profile_set "Plan review" off`), as a project can: it has a case of its own.

profile_set() {
    local file=.specs/PROJECT.md
    mkdir -p .specs
    [ -f "$file" ] || printf '# Project profile\n' > "$file"
    NAME="$1" VALUE="$2" node -e '
        const fs = require("node:fs");
        const [file] = process.argv.slice(1);
        const { NAME, VALUE } = process.env;
        const lines = fs.readFileSync(file, "utf8").split("\n");
        const at = lines.findIndex((line) => line.startsWith(`- ${NAME}:`));
        if (at === -1) lines.push(`- ${NAME}: ${VALUE}`, "");
        else lines[at] = `- ${NAME}: ${VALUE}`;
        fs.writeFileSync(file, lines.join("\n"));
    ' "$file"
}
