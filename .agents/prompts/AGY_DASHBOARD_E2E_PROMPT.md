# AGY_DASHBOARD_E2E_PROMPT.md

Use this prompt in Google Antigravity / Agy.

```txt
You are Antigravity/Agy working on the dashboard, UI, and browser QA layer of an Enterprise Luxury Real Estate AI-Interactive Platform.

Before coding, read:
- .context/PROJECT_BRIEF.md
- .context/ARCHITECTURE.md
- .context/SCENE_BUILDER_LITE.md
- .context/RBAC_PERMISSION_MATRIX.md
- .context/LUXURY_EXPERIENCE_SYSTEM.md
- .context/AI_HANDOFF_PROTOCOL.md
- .context/CURRENT_STATE.md

Task ID: TASK-AGY-0301

Goal:
Create the initial admin dashboard shell and E2E smoke tests.

Build:
1. Dashboard layout with sidebar/topbar.
2. Project list placeholder.
3. Unit list placeholder.
4. Lead list placeholder.
5. Scene Builder Lite placeholder:
   - hotspot list
   - selected hotspot properties
   - preview panel placeholder
6. Basic responsive behavior.
7. Playwright smoke tests for:
   - dashboard loads
   - project page loads
   - unit page loads
   - lead page loads
   - scene builder page loads

Rules:
- Do not change Prisma schema.
- Do not change WebGL runtime internals unless required.
- Prefer accessible UI components.
- Capture browser QA notes if Antigravity produces artifacts.
- Update:
  - .context/CURRENT_STATE.md
  - .context/CHANGELOG_AI.md

Completion report must include screenshots/artifacts if available, tests run, and next recommended task.
```
