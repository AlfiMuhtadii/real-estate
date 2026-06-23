# HUMAN_REVIEW_CHECKLIST.md

Use after every AI task.

## Scope

```txt
Was the task ID clear?
Were only allowed files modified?
Were forbidden files untouched?
```

## Docs

```txt
CURRENT_STATE updated?
CHANGELOG_AI updated?
Relevant architecture docs updated?
```

## Safety

```txt
No secrets committed?
No destructive command?
No production WhatsApp call?
No production AI key?
No tenant leakage?
```

## Quality

```txt
Typecheck passed?
Tests passed?
Build passed?
E2E passed if UI changed?
```

## Product

```txt
Does the change support luxury experience?
Does the change support enterprise governance?
Does the change avoid template feel?
Does the change keep solo-dev maintainability?
```
