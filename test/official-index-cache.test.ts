import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { expect, it, vi } from "vitest";

it("still uses the signed loader on every official lookup even when a TTL is configured", async () => {
  const signed = vi.fn()
    .mockResolvedValueOnce({ components: [{ name: "button", description: "revision A" }] })
    .mockResolvedValueOnce({ components: [{ name: "button", description: "revision B" }] });
  const unsigned = vi.fn();
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "official-index-test", version: "1.0.0" });

  vi.resetModules();
  vi.stubEnv("FRAKMENT_REGISTRY", "https://www.arrafi.dev/frakment");
  vi.stubEnv("MCP_CACHE_TTL", "60");
  vi.doMock("../src/registry-signature.ts", () => ({
    fetchSignedRegistryJson: signed,
    fetchSignedSkillsManifest: vi.fn(),
  }));
  vi.doMock("../src/fetch-registry-json.ts", () => ({
    fetchRegistryBytes: vi.fn(),
    fetchRegistryJson: unsigned,
  }));
  vi.doMock("@modelcontextprotocol/sdk/server/stdio.js", () => ({
    StdioServerTransport: vi.fn(function () {
      return serverTransport;
    }),
  }));

  try {
    await import("../src/index.ts");
    await client.connect(clientTransport);
    const first = await client.callTool({ name: "search_components", arguments: { query: "button" } });
    const second = await client.callTool({ name: "search_components", arguments: { query: "button" } });
    expect(first.content).toEqual([expect.objectContaining({ text: expect.stringContaining("revision A") })]);
    expect(second.content).toEqual([expect.objectContaining({ text: expect.stringContaining("revision B") })]);
    expect(signed).toHaveBeenCalledTimes(2);
    expect(unsigned).not.toHaveBeenCalled();
  } finally {
    await clientTransport.close();
    vi.unstubAllEnvs();
    vi.doUnmock("../src/registry-signature.ts");
    vi.doUnmock("../src/fetch-registry-json.ts");
    vi.doUnmock("@modelcontextprotocol/sdk/server/stdio.js");
    vi.resetModules();
  }
});
