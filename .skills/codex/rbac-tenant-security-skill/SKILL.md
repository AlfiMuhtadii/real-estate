---
name: rbac-tenant-security-skill
description: Enforce tenant isolation, object-level authorization, RBAC, and secure admin mutation rules.
---


# RBAC Tenant Security Skill

Use for auth, RBAC, and tenant-scoped access.

## Required Checks

```txt
authenticated user
tenant membership
role permission
object belongs to tenant
field-level restriction if needed
```

## Query Rule

Bad:

```txt
findById(id)
```

Good:

```txt
findFirst({ where: { id, tenantId } })
```

## Mutation Rule

Every admin mutation writes audit log.

## Forbidden

```txt
No cross-tenant access.
No client-provided tenant_id trust without server validation.
No role bypass for convenience.
```
