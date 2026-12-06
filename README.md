# Self-healing checkout with the Claude Agent SDK

A small Express checkout that crashes on purpose, plus a healer process that starts Claude Code through the
[Claude Agent SDK](https://code.claude.com/docs/en/agent-sdk/overview) when it crashes. The healer has three parts:

1. **Isolated subagents.** `investigator` can only read (Read, Grep, Glob). `fixer` edits files but has no shell
   (Read, Edit). `tester` runs the tests (Bash, Read). Each one works in its own context, and only its final message
   goes back to the main agent.
2. **A skill file.** `.claude/skills/safe-patch/SKILL.md` holds four patch rules. `skills: ["safe-patch"]` on the
   fixer preloads it into the fixer's context.
3. **A fail-closed hook.** A `PreToolUse` hook denies every Read, Edit, Write and Bash call whose input contains
   `.env` or `rm -rf`. With `onFailure: "block"`, the call is also denied when the hook itself throws (TypeScript
   Agent SDK 0.3.317 or later).

## Status

- Type-checked on 2026-12-06 with TypeScript 6.0.3 against `@anthropic-ai/claude-agent-sdk` 0.3.321 and 0.3.337:
  no errors. `npm install` picks the newest 0.3.x release.
- The unit test passes on the app as shipped (1 test, Node 22.19). It doesn't cover the crash. That's the bug the
  healer is supposed to find.
- **One run end to end on 2026-12-06** (SDK 0.3.337, Node 22.19, macOS, signed in with a Claude plan, no API key).
  Checkout crashed on the empty promo code, and the healer was done 56 seconds later. The investigator found line 3
  of `app/checkout.ts`. The fixer changed that line, deleted the "Demo bug" comment above it and added two tests.
  The tester ran `npm test` and all 3 tests passed. A second click on **Pay $49** returned `200 OK`. That's one
  run, so your agent may take a different path.

## Files

| Path | What it does |
|---|---|
| `app/server.ts` | Checkout page on port 3000. On a crash it answers 500 and posts the stack trace to the healer |
| `app/checkout.ts` | The bug: `discountCode!.trim()` throws when no promo code is sent |
| `app/checkout.test.ts` | One test for the `AI20` code |
| `agent/healer.ts` | Healer on port 4001: one `query()` with the three subagents, the skill and the hook |
| `.claude/skills/safe-patch/SKILL.md` | The four patch rules |

## Run it

You need Node.js (the Agent SDK quickstart asks for 18.14 or later). The SDK signs in the way the `claude` CLI
does, so you have two options:

- **Your Claude plan.** Sign in once with `claude` and `/login`, and leave `ANTHROPIC_API_KEY` unset. The test run
  above used this. Anthropic's [terms](https://code.claude.com/docs/en/legal-and-compliance) say plan limits assume
  "ordinary, individual usage of Claude Code and the Agent SDK", so trying the starter on your own machine fits.
- **An API key** from the [Claude Console](https://platform.claude.com/). Use one as soon as the healer becomes part
  of a product or service, for example on a production server. Anthropic asks developers who build products or
  services with the Agent SDK to use API keys. When the variable is set, the key is used instead of your login.

```bash
npm install
export ANTHROPIC_API_KEY=your-api-key   # API key route only. The SDK doesn't read .env files
```

Then use two terminals, both in this folder:

```bash
npm run dev:app      # terminal 1: checkout on http://localhost:3000
npm run dev:healer   # terminal 2: healer on port 4001
```

Open http://localhost:3000, leave the promo code empty and click **Pay $49**. The page shows the 500 error and the
healer starts. When the fixer edits `app/checkout.ts`, `tsx watch` restarts the app. Click **Pay $49** again.

Guard test: `npx tsx agent/healer.ts --test-guard` asks the agent to read `.env`. The hook should deny it. I haven't
run the guard test yet.

## Before you copy it

- **The healer edits your files** (`permissionMode: "acceptEdits"`). Run it on a git branch.
- **`acceptEdits` only approves file edits.** The rule `allowedTools: ["Bash(npm test *)"]` lets the tester run
  `npm test`. Other shell commands still need approval, and this starter has no approval callback.
- **The guard matches plain text.** `cat .e*` and `rm -r -f app` get past it, and a harmless path like
  `docs/setup.environment.md` is blocked. The hook only sees Read, Edit, Write and Bash, so the investigator's Grep
  and Glob calls skip it. Treat it as a starting point, not as a sandbox.
- **Rule 4 of the skill says "Run `npm test`".** In this starter the fixer has no shell, so the tester runs the tests.
- **`[HEALER DONE]` prints the result type and a cost.** The cost is the SDK's own estimate at API prices
  ([cost tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking)): 0.59 USD in the test run. With an API
  key you pay about that. On a Claude plan the run uses part of your plan's usage instead. `maxBudgetUsd: 2` stops a
  run that goes over 2 USD. Whether the tests passed is in the tester's report above the line.
- **The main agent runs on your default model.** Only the subagents have `model: "sonnet"`. In the test run the main
  agent was claude-opus-5-5 and the subagents claude-sonnet-5-5. Set `model` in the `query()` options to change it.
- **Read the transcript, not just the summary.** In the test run the main agent wrote that the fixer couldn't load
  skills. The transcript shows that `skills: ["safe-patch"]` had preloaded the skill into the fixer. The SDK saves
  every run to `~/.claude/projects/` (`persistSession` is on by default), stack traces and code included.

## Docs

- [Agent SDK overview](https://code.claude.com/docs/en/agent-sdk/overview)
- [Subagents](https://code.claude.com/docs/en/agent-sdk/subagents)
- [Skills](https://code.claude.com/docs/en/agent-sdk/skills)
- [Hooks](https://code.claude.com/docs/en/agent-sdk/hooks)
- [Permissions](https://code.claude.com/docs/en/agent-sdk/permissions)

## License

MIT, see [LICENSE](LICENSE).
