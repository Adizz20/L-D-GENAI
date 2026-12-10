import assert from "node:assert/strict";
import test from "node:test";

import { createApp } from "../src/app.js";
import { createExpenseStore } from "../src/expenses/store.js";

/** Start the app on an ephemeral port and return a fetch helper. */
async function withServer(app, run) {
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
  });
  const { port } = server.address();
  try {
    await run((path, init) => fetch(`http://127.0.0.1:${port}${path}`, init));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const post = (body) => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

test("returns the final natural-language response only", async () => {
  let received;
  const app = createApp({
    apiKey: "test-key",
    agentRunner: async (options) => {
      received = options;
      return { response: "You have spent INR 13,500 this month.", toolCalls: [{ tool: "get_total_expenses", input: {} }] };
    },
  });

  await withServer(app, async (request) => {
    const response = await request("/expenses/chat", post({ prompt: "How much have I spent?" }));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { response: "You have spent INR 13,500 this month." });
  });

  assert.equal(received.prompt, "How much have I spent?");
  assert.equal(received.authorization, null);
});

test("passes explicit confirmation through as authorization", async () => {
  const store = createExpenseStore();
  let received;
  const app = createApp({
    apiKey: "test-key",
    store,
    agentRunner: async (options) => {
      received = options;
      return { response: "Added INR 500 to food." };
    },
  });

  await withServer(app, async (request) => {
    const response = await request(
      "/expenses/chat",
      post({ prompt: "Yes, add INR 500 to food.", confirmExpense: { category: "food", amount: 500 } }),
    );
    assert.equal(response.status, 200);
  });

  assert.deepEqual(received.authorization, { confirmed: true, category: "food", amount: 500 });
});

test("rejects invalid prompts before invoking the agent", async () => {
  let invoked = false;
  const app = createApp({
    apiKey: "test-key",
    agentRunner: async () => {
      invoked = true;
      return { response: "unused" };
    },
  });

  await withServer(app, async (request) => {
    for (const body of [{}, { prompt: "" }, { prompt: "   " }, { prompt: 42 }]) {
      const response = await request("/expenses/chat", post(body));
      assert.equal(response.status, 400, JSON.stringify(body));
      assert.equal((await response.json()).error, "invalid_prompt");
    }
    const long = await request("/expenses/chat", post({ prompt: "a".repeat(501) }));
    assert.equal(long.status, 400);
  });

  assert.equal(invoked, false);
});

test("rejects malformed expense confirmations", async () => {
  const app = createApp({ apiKey: "test-key", agentRunner: async () => ({ response: "unused" }) });

  await withServer(app, async (request) => {
    for (const confirmExpense of [{ category: "food" }, { category: "", amount: 5 }, { category: "food", amount: -5 }]) {
      const response = await request("/expenses/chat", post({ prompt: "add it", confirmExpense }));
      assert.equal(response.status, 400, JSON.stringify(confirmExpense));
      assert.equal((await response.json()).error, "invalid_confirmation");
    }
  });
});

test("responds 503 when the Google key is missing", async () => {
  const app = createApp({ apiKey: undefined, agentRunner: async () => ({ response: "unused" }) });
  await withServer(app, async (request) => {
    const response = await request("/expenses/chat", post({ prompt: "How much have I spent?" }));
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error, "agent_unavailable");
  });
});

test("maps agent failures to a safe 502 without leaking details", async () => {
  const app = createApp({
    apiKey: "test-key",
    agentRunner: async () => {
      throw new Error("secret internal detail: quota 429");
    },
  });

  await withServer(app, async (request) => {
    const response = await request("/expenses/chat", post({ prompt: "How much have I spent?" }));
    assert.equal(response.status, 502);
    const body = await response.json();
    assert.equal(body.error, "agent_error");
    assert.ok(!JSON.stringify(body).includes("quota"));
  });
});
