---
name: audit-log-discipline-skill
description: Ensure admin and system-critical mutations produce audit logs.
---


# Audit Log Discipline Skill

Use for mutation-heavy backend tasks.

## Audit Required For

```txt
project create/update/delete
unit price/status change
lead status change
role/permission change
template change
automation change
scene publish
```

## Audit Fields

```txt
tenant_id
actor_user_id
action
entity_type
entity_id
before_data
after_data
request_id
created_at
```
