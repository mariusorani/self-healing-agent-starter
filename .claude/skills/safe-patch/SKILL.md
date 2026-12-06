---
name: safe-patch
description: Minimal, test-verified production bugfix rules for checkout and API routes.
---

# Safe Production Patch Rules

1. **Minimal Diff Only**: Fix only the root cause. Never refactor unrelated files or install new npm packages.
2. **Defensive Inputs**: Handle `undefined`, `null`, and empty inputs explicitly without throwing.
3. **Mandatory Regression Test**: Add or update a test in `app/checkout.test.ts` covering the exact crash payload.
4. **Verify Before Done**: Run `npm test` and confirm all tests pass before finishing.
