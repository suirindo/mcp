import assert from "node:assert/strict";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const ttlSeconds = 2;
const rounds = 6;
const serverFile = fileURLToPath(new URL("../dist/src/index.js", import.meta.url));

async function run(ttl) {
  let gets = 0;
  let revision = "A";
  let otherRequests = 0;
  const http = createServer((req, res) => {
    if (req.method !== "GET" || req.url !== "/r/index.json") {
      otherRequests++;
      res.writeHead(404).end();
      return;
    }
    gets++;
    const components = Array.from({ length: 500 }, (_, i) => ({
      name: i === 0 ? "button" : `part-${i}`,
      description: i === 0 ? `fixture revision ${revision}` : `Fixture part ${i}`,
    }));
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ components }));
  });
  const listening = once(http, "listening");
  http.listen(0, "127.0.0.1");
  await listening;
  const { port } = http.address();
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [serverFile],
    env: {
      FRAKMENT_REGISTRY: `http://127.0.0.1:${port}`,
      MCP_CACHE_TTL: String(ttl),
      NO_PROXY: "127.0.0.1",
    },
    stderr: "pipe",
  });
  transport.stderr?.resume();
  const client = new Client({ name: "frakment-index-cache-bench", version: "1.0.0" });
  const operations = [
    ["list_components", {}],
    ["search_components", { query: "button" }],
    ["get_install_command", { name: "button" }],
  ];
  let calls = 0;
  async function text(name, args) {
    calls++;
    const result = await client.callTool({ name, arguments: args });
    assert.notEqual(result.isError, true);
    return result.content.map((piece) => piece.text ?? "").join("\n");
  }
  try {
    await client.connect(transport);
    for (let i = 0; i < rounds; i++) {
      for (const [name, args] of operations) {
        const response = await text(name, args);
        assert.match(response, name === "get_install_command" ? /npx frakment add button/ : /button: fixture revision A/);
      }
    }
    assert.equal(gets, ttl === 0 ? rounds * operations.length : 1);
    revision = "B";
    const search = operations[1];
    assert.match(await text(...search), ttl === 0 ? /fixture revision B/ : /fixture revision A/);
    if (ttl > 0) {
      await sleep(ttl * 1_000 + 100);
      assert.match(await text(...search), /fixture revision B/);
    }
    assert.equal(gets, ttl === 0 ? rounds * operations.length + 1 : 2);
    assert.equal(otherRequests, 0);
    return { ttlSeconds: ttl, toolCalls: calls, indexGets: gets, otherRequests };
  } finally {
    await client.close();
    await new Promise((resolve) => http.close(resolve));
  }
}

console.log(JSON.stringify(await run(0)));
console.log(JSON.stringify(await run(ttlSeconds)));
