import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";

const silentLogger = { log() {}, warn() {}, error() {} };

async function withServer(agent, run) {
  const app = createApp({ agent, logger: silentLogger });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("POST /shopping/chat returns { response } for a valid prompt", async () => {
  const agent = {
    tools: ["search_product"],
    async invoke(prompt) {
      assert.equal(prompt, "Price of MacBook Air?");
      return "The MacBook Air costs INR 90,000 and 3 units are in stock.";
    }
  };

  await withServer(agent, async (base) => {
    const res = await fetch(`${base}/shopping/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt: "Price of MacBook Air?" })
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(Object.keys(body), ["response"]);
    assert.match(body.response, /INR 90,000/);
  });
});

test("POST /shopping/chat rejects missing or empty prompts with 400", async () => {
  const agent = { async invoke() { throw new Error("should not run"); } };
  await withServer(agent, async (base) => {
    for (const payload of [{}, { prompt: "" }, { prompt: "   " }, { prompt: 42 }]) {
      const res = await fetch(`${base}/shopping/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload)
      });
      assert.equal(res.status, 400);
      const body = await res.json();
      assert.equal(body.error, "Invalid request body");
    }
  });
});

test("upstream failures return 502 instead of crashing", async () => {
  const agent = {
    async invoke() {
      throw new Error("Gemini quota exceeded");
    }
  };
  await withServer(agent, async (base) => {
    const res = await fetch(`${base}/shopping/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt: "Is Dell Inspiron available?" })
    });
    assert.equal(res.status, 502);
    const body = await res.json();
    assert.match(body.error, /temporarily unavailable/);
  });
});

test("empty model text is treated as a failure", async () => {
  const agent = { async invoke() { return "   "; } };
  await withServer(agent, async (base) => {
    const res = await fetch(`${base}/shopping/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt: "hi" })
    });
    assert.equal(res.status, 502);
    assert.match((await res.json()).error, /could not produce an answer/);
  });
});

test("GET /health reports the registered tools", async () => {
  const agent = { tools: ["search_product", "filter_products"], async invoke() { return "x"; } };
  await withServer(agent, async (base) => {
    const res = await fetch(`${base}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body.tools, ["search_product", "filter_products"]);
  });
});
