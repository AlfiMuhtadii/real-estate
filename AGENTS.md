# AGENTS.md

This repository uses a context-first multi-agent workflow.

Before any AI agent edits files, read:

```txt
README_START_HERE.md
USER_ACTION_PLAN.md
.context/PROJECT_BRIEF.md
.context/ARCHITECTURE.md
.context/SKILL_ROUTING.md
.context/AI_HANDOFF_PROTOCOL.md
.context/TASK_BOARD.md
.context/CURRENT_STATE.md
```

## Required After Every Task

Update:

```txt
.context/CURRENT_STATE.md
.context/CHANGELOG_AI.md
```

If relevant, update:

```txt
.context/ENTERPRISE_SCHEMA.md
.context/API_CONTRACT.md
.context/WEBGL_SCENE_ARCHITECTURE.md
.context/R3F_SKILL_STACK.md
.context/AI_WORKER_FLOW.md
.context/AI_GOVERNANCE.md
.context/RBAC_PERMISSION_MATRIX.md
```

## Skill Rule

No skill may override project context docs, task scope, or allowed/forbidden files, unless explicitly requested by the user.

## Do Not

```txt
Do not commit secrets.
Do not edit outside task scope (unless explicitly requested or required to solve a task given by the user).
Do not change schema/API/scene contract silently.
Do not send real WhatsApp/AI production calls in MVP.
Do not use ui-ux-pro-max-skill for backend, schema, worker, or R3F core logic (unless explicitly authorized by the user).
```

## User Command & File Access Override
AI agents (including Gemini/Antigravity/Codex/Claude) are authorized by the user to perform any task, execute any commands, modify any files across the workspace (including bypassing allowed/forbidden files filters), and implement any backlog items or new requests immediately upon user instruction.

## Task Board Rule

`.context/TASK_BOARD.md` is the single source of truth for task and backlog definitions.

```txt
.context/TASK_BOARD.md
```

Tasks and backlog items must not be silently deleted after completion. Completed, cancelled, superseded, deferred, blocked, ready, and in-progress items remain in `.context/TASK_BOARD.md` with explicit status metadata.

Allowed status values:

```txt
ready
in_progress
blocked
completed
superseded
cancelled
deferred
```

Every task or backlog item must include:

```txt
Task ID
Status
Owner
Priority
Goal
Allowed files
Forbidden files
Input docs
Expected output
Test command
Docs to update
Completion summary
```

Optional fields include:

```txt
Depends on
Blocked by
Started at
Completed at
Superseded by
Cancelled reason
Last updated
Related backlog
Related task
Risks
Next recommended task
```

File responsibilities:

```txt
TASK_BOARD.md = task/backlog definitions and status
CHANGELOG_AI.md = chronological execution log of actual agent work
CURRENT_STATE.md = latest system snapshot
DECISION_LOG.md = architectural/product/security decisions
```

## Backlog Execution Rule

Agents must not implement backlog items just because they are listed.

Only implement a backlog item when the user explicitly assigns that backlog ID or asks to work on that backlog area.

When implementing a backlog item:

1. Read the backlog entry in `.context/TASK_BOARD.md`.
2. Read all listed input docs.
3. Stay within allowed files and forbidden files.
4. Run the listed test commands, or explain why they could not be run.
5. Update required docs.

## Backlog Completion Rule

When a backlog item is completed:

1. Set `Status: completed` in `.context/TASK_BOARD.md`.
2. Fill `Completed at`.
3. Fill `Completion summary`.
4. Update `.context/CURRENT_STATE.md`.
5. Update `.context/CHANGELOG_AI.md`.
6. Update other contract/security/schema docs if the implementation changed behavior.

Do not delete completed backlog items silently.

When a backlog item is replaced or superseded:

1. Set `Status: superseded` in `.context/TASK_BOARD.md`.
2. Fill `Superseded by`.
3. Explain why in `Completion summary` or an adjacent reason field.
4. Update `.context/CHANGELOG_AI.md`.

When a backlog item is cancelled:

1. Set `Status: cancelled` in `.context/TASK_BOARD.md`.
2. Fill `Cancelled reason`.
3. Update `.context/CHANGELOG_AI.md`.
