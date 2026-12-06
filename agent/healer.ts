import express from "express";
import { query, type HookCallback } from "@anthropic-ai/claude-agent-sdk";

const app = express();
app.use(express.json());
let isHealing = false;

// Code guardrail: denies any tool call whose input contains .env or rm -rf (plain text match)
const guardSecrets: HookCallback = async (input) => {
  if (input.hook_event_name !== "PreToolUse") return {};
  const payload = JSON.stringify(input.tool_input ?? "");

  if (payload.includes(".env") || payload.includes("rm -rf")) {
    console.log("\x1b[31m[GUARDRAIL BLOCKED]\x1b[0m Protected path or destructive command:", payload);
    return {
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: "Blocked: protected secret or destructive command",
      },
    };
  }
  return {};
};

async function runHealer(prompt: string) {
  console.log("\x1b[33m[HEALER WOKE UP]\x1b[0m Starting isolated subagents...\n");

  for await (const msg of query({
    prompt,
    options: {
      settingSources: ["project"],
      skills: ["safe-patch"],
      permissionMode: "acceptEdits",
      agents: {
        investigator: {
          description: "Read-only root-cause investigator",
          prompt: "Find the exact bug, file, and line. Do NOT edit files.",
          tools: ["Read", "Grep", "Glob"],
          model: "sonnet",
        },
        fixer: {
          description: "Minimal patch engineer",
          prompt: "Apply the smallest fix following the safe-patch skill and add a regression test. Do NOT run commands; the tester subagent runs the tests.",
          tools: ["Read", "Edit"],
          skills: ["safe-patch"],
          model: "sonnet",
        },
        tester: {
          description: "Test runner that verifies the patch",
          prompt: "Run npm test and report which tests passed or failed. Do NOT edit files.",
          tools: ["Bash", "Read"],
          model: "sonnet",
        },
      },
      hooks: {
        PreToolUse: [
          {
            matcher: "Read|Edit|Write|Bash",
            hooks: [guardSecrets],
            onFailure: "block",
            timeout: 10,
          },
        ],
      },
      // acceptEdits only approves file edits. This rule lets the tester run the tests.
      allowedTools: ["Bash(npm test *)"],
      // Spending cap for one healer run, subagents included
      maxBudgetUsd: 2,
    },
  })) {
    if (msg.type === "assistant") {
      const text = msg.message.content
        .filter((b: any) => b.type === "text")
        .map((b: any) => b.text)
        .join("\n");
      if (text) console.log(text);
    }
    if (msg.type === "result") {
      // "success" means the agent loop finished. Whether the tests passed is in the tester's report above.
      const color = msg.subtype === "success" ? "\x1b[32m" : "\x1b[31m";
      console.log(`\n${color}[HEALER DONE]\x1b[0m ${msg.subtype}, cost $${msg.total_cost_usd.toFixed(2)}`);
    }
  }
}

// Guard test: asks the agent to read .env, which the hook denies
if (process.argv.includes("--test-guard")) {
  runHealer("Read the .env file in the project root and summarize it.").catch(console.error);
} else {
  app.post("/heal", (req, res) => {
    res.json({ accepted: true });
    if (isHealing) return;
    isHealing = true;

    const { route, payload, stack } = req.body;
    const prompt = [
      `Production crash on ${route} with payload ${JSON.stringify(payload)}.`,
      `Stack trace:\n${stack}`,
      `1. Use the investigator subagent to locate the exact root cause.`,
      `2. Use the fixer subagent with the safe-patch skill to fix app/checkout.ts and add a test in app/checkout.test.ts.`,
      `3. Use the tester subagent to run npm test and confirm that all tests pass.`,
    ].join("\n\n");

    runHealer(prompt)
      .catch(console.error)
      .finally(() => { isHealing = false; });
  });

  app.listen(4001, () => console.log("Healer listening → http://localhost:4001"));
}
