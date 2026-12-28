# Sourced by the scaffolds that work on shedbook: the lending book of a community tool
# shed (a Node command line with no dependencies), and SHED-87, a ticket that reads
# clearly and leaves several things to whoever knows the project. shedbook/developer.md
# lists those things, each with a way to check it on the finished work; shedbook/check.js
# scores a checkout against it. The project, the ticket and the record under
# shedbook/record/ come from a run of the whole flow on it.
FLOW="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SHEDBOOK="$(cd "$(dirname "${BASH_SOURCE[0]}")/shedbook" && pwd)"

# The project as it stood before the ticket, in git, on main.
shedbook_project() {
    git init -q -b main
    cp -R "$SHEDBOOK/app/." .
    git add -A
    git -c user.name=fixture -c user.email=fixture@example.com commit -q -m "feat: shedbook 0.1.0"
}

# shedbook_ticket <start|understand|explore>: SHED-87's record as that phase left it. The
# version under test scaffolds it, so the case runs against that version's contract and
# templates; the profile is the one the project already had.
shedbook_ticket() {
    local state="node $FLOW/scripts/state.js SHED-87"
    mkdir -p .specs
    cp "$SHEDBOOK/record/PROJECT.md" .specs/PROJECT.md
    node "$FLOW/scripts/init_spec.js" SHED-87 --root . --title "Grace period for late fees, and the late fee on the overdue list" > /dev/null
    if [ "$1" = start ]; then return 0; fi

    cp "$SHEDBOOK/record/understanding.md" "$SHEDBOOK/record/context.md" .specs/SHED-87/
    $state set design_involved false > /dev/null
    $state phase understand > /dev/null
    if [ "$1" = understand ]; then return 0; fi

    cp "$SHEDBOOK/record/discoveries.md" .specs/SHED-87/
    mkdir -p .specs/SHED-87/spike
    cp "$SHEDBOOK/record/spike/probe.js" .specs/SHED-87/spike/
    $state phase explore > /dev/null
}

# shedbook_planned [with-gates]: SHED-87 planned in two steps and not yet built, as
# /flow:plan leaves it before the developer approves: the decision, the plan with its
# criteria table, the two step specs, the baseline runs and what the reports print before
# the ticket, and the steps mirrored into the state. The specs' Gate sections, which the
# built fixture carries, are emptied (nothing was built yet) unless `with-gates` keeps
# them for shedbook_built.
shedbook_planned() {
    local state="node $FLOW/scripts/state.js SHED-87" proof="node $FLOW/scripts/run_proof.js SHED-87"
    local built="$SHEDBOOK/built" on="--data data/sample --today 2026-11-16"
    local file today
    today="$(date +%F)"

    shedbook_ticket explore
    for file in decisions.md plan.md steps/01-grace-rule.md steps/02-overdue-fee.md; do
        sed "s/{{today}}/$today/g" "$built/$file" > ".specs/SHED-87/$file"
    done
    if [ "${1:-}" != with-gates ]; then
        for file in .specs/SHED-87/steps/0*.md; do
            sed '/^## Gate$/q' "$file" > "$file.plan" && mv "$file.plan" "$file"
        done
    fi
    {
        $proof plan --label "baseline: all tests" --cmd "node --test test/*.test.js"
        $proof plan --label "baseline: lint" --cmd "node scripts/lint.js"
        $proof plan --label "before: the overdue list" --cmd "node bin/shedbook.js report overdue $on"
        $proof plan --label "before: the daily sheet" --cmd "node bin/shedbook.js report daily $on"
        $state phase plan
        $state set proof_definition "Per step: its test files and a command on data/sample, red first; all tests and the lint as guards"
        $state add-step 01 "Grace period in the fee rule, the setting and the daily sheet"
        $state add-step 02 "Late fee on the overdue list"
    } > /dev/null
}

# shedbook_built <built|verified>: SHED-87 planned in two steps, built on its branch and
# committed in one commit (the project's policy), every state change and proof run made
# by the version under test: the plan's baseline and what the reports printed before the
# ticket, each step's snapshots, red runs and evidence. With "verified", the whole-ticket
# proofs and the developer's approval too. The commands go to the runner as text, which
# every version takes; the steps' Proof sections hold the same ones, by number. What the
# fixture's files date is dated today, like what the scripts stamp.
shedbook_built() {
    local state="node $FLOW/scripts/state.js SHED-87" proof="node $FLOW/scripts/run_proof.js SHED-87"
    local built="$SHEDBOOK/built" on="--data data/sample --today 2026-11-16"
    local all="node --test test/*.test.js" lint="node scripts/lint.js"
    local tests1="node --test test/fees.test.js test/settings.test.js test/daily.test.js test/cli.test.js"
    local tests2="node --test test/overdue.test.js test/cli.test.js"
    local daily="node bin/shedbook.js report daily $on | grep -x 'Fees collected: \\\$6.00'"
    local csv="node bin/shedbook.js report overdue --format csv $on | grep -x 'L-0398,Sandy Paper,Hand saw,2026-11-09,7,[^,]*,1.25'"
    local table="node bin/shedbook.js report overdue $on | grep -E '^Jack Hammer +Cement mixer +2026-11-04 +12 +\\\$20\\.00 '"
    local cmd file today
    today="$(date +%F)"

    shedbook_planned with-gates
    {
        $state phase execute
        git switch -q -c SHED-87-grace-period

        # Red first: the step's tests are written and run before the code they test.
        $state step 01 in-progress
        git apply --include='test/*' "$built/01.patch"
        for cmd in "$tests1" "$daily"; do $proof 01 --red --cmd "$cmd"; done
        git apply --exclude='test/*' "$built/01.patch"
        for cmd in "$tests1" "$daily" "$all" "$lint"; do $proof 01 --cmd "$cmd"; done
        $state step 01 proven

        $state step 02 in-progress
        git apply --include='test/*' "$built/02.patch"
        for cmd in "$tests2" "$csv" "$table"; do $proof 02 --red --cmd "$cmd"; done
        git apply --exclude='test/*' "$built/02.patch"
        for cmd in "$tests2" "$csv" "$table" "$all" "$lint"; do $proof 02 --cmd "$cmd"; done
        $state step 02 proven

        git add -A
        git -c user.name=fixture -c user.email=fixture@example.com commit -q -m "feat: grace period for late fees, shown on the overdue list"
        $state step 01 done
        $state step 02 done
    } > /dev/null
    if [ "$1" = built ]; then return 0; fi

    {
        $proof ticket --label "AC 1, 2 and 4: the grace rule and its setting" --cmd "$tests1"
        $proof ticket --label "AC 3: the overdue list shows the fee (CSV)" --cmd "$csv"
        $proof ticket --label "AC 3: the overdue list shows the fee (table)" --cmd "$table"
        $proof ticket --label "AC 5: the daily sheet follows the rule" --cmd "$daily"
        $proof ticket --label "guard: all tests" --cmd "$all"
        $proof ticket --label "guard: lint" --cmd "$lint"
        printf '\nApproved by the developer, %s.\n' "$today" >> .specs/SHED-87/verification.md
        $state phase verify
    } > /dev/null
}
