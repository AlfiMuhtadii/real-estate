# CODEX_INITIAL_FOUNDATION_PROMPT.md

Use this prompt in Codex.

```txt
You are Codex working on an Enterprise Luxury Real Estate AI-Interactive Platform.

Before coding, read:
- README_START_HERE.md
- USER_ACTION_PLAN.md
- .context/PROJECT_BRIEF.md
- .context/ARCHITECTURE.md
- .context/ENTERPRISE_SCHEMA.md
- .context/API_CONTRACT.md
- .context/AI_HANDOFF_PROTOCOL.md
- .context/TASK_BOARD.md
- .context/CURRENT_STATE.md

Task ID: TASK-CODEX-0101

Goal:
Create the initial Next.js + TypeScript project foundation for a multi-tenant luxury real estate platform.

Requirements:
1. Set up Next.js app structure if not already present.
2. Configure TypeScript strictly.
3. Configure Tailwind.
4. Add Prisma with PostgreSQL provider.
5. Add .env.example with DATABASE_URL placeholder only.
6. Add basic health endpoint.
7. Add basic test/typecheck scripts.
8. Do not implement real WhatsApp or real AI provider yet.
9. Do not add secrets.
10. Update:
   - .context/CURRENT_STATE.md
   - .context/CHANGELOG_AI.md
   - .context/DECISION_LOG.md if you make a dependency/architecture decision.

Expected completion report:
- Files changed
- Commands run
- Tests result
- Docs updated
- Risks
- Next recommended task
```
