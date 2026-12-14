# CLAUDE.md

Project: **System, a personalized fitness tracker** (Expo + TypeScript + Firebase).
The full build plan is in `PLAN.md`. Work through its milestones in order (M0 → M8).

## Workflow
- Before starting a milestone, re-read its section in `PLAN.md` and list the tasks.
- At the end of each milestone: run `npx tsc --noEmit`, `npm run lint` and `npm test`, fix failures, then commit and push.
- Tick off finished milestones in `PLAN.md` (add ✅ next to the heading) in the same commit.

## Commit rules (important)
- Commit as the repository owner only, using the git identity already configured (`git config user.name` / `user.email`). Never change the git config.
- **Do not add `Co-Authored-By` lines, "Generated with Claude Code" footers, or any other AI attribution** to commits or PRs.
- One commit per milestone, using the commit message given in `PLAN.md` (Conventional Commits style), then `git push origin main`.
- Never commit `.env`, Firebase service-account keys or other secrets.

## Code conventions
- TypeScript strict mode; no `any` unless justified in a comment.
- Path alias `@/` → `src/`.
- Shared zod schemas in `src/lib/schemas.ts` validate both forms and Firestore writes.
- Muscle IDs come only from `src/lib/muscles.ts`.
- Colors and spacing come from theme tokens. Every screen must work in light and dark mode.
- Firestore access goes through `src/features/*/api.ts`, never directly from screens.
