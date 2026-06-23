# CODEX_SCHEMA_PROMPT.md

```txt
You are Codex.

Task ID: TASK-CODEX-0102

Read:
- .context/ENTERPRISE_SCHEMA.md
- .context/API_CONTRACT.md
- .context/RBAC_PERMISSION_MATRIX.md
- .context/DATA_PRIVACY_AND_CONSENT.md
- .context/AI_HANDOFF_PROTOCOL.md

Goal:
Implement MVP Prisma schema for the Enterprise Luxury Real Estate AI-Interactive Platform.

Implement these domain groups:
- tenant/user/rbac
- project/property/unit/room
- media/gallery
- scene config/hotspots/camera paths
- visitor sessions/interactions
- leads/lead events/lead interests
- ai jobs
- message templates/outbound messages
- audit logs
- consent records

Rules:
- All business tables must have tenant_id.
- All mutable tables should have created_at/updated_at.
- Use enums for status fields.
- Add indexes for tenant_id, project_id, lead_id, status, created_at where relevant.
- Add seed data for one demo tenant, one project, three units, rooms, scene config, hotspots, and dummy leads.
- Run prisma validate/generate.
- Update docs.

Do not implement production credentials or external providers.
```
