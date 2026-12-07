# @frakment/mcp

Connect MCP-compatible AI clients to the [Frakment component registry](https://www.arrafi.dev/frakment/docs).

Use it to discover and search React components, inspect their source and dependencies, get install commands, and compose components into common UI scenarios.

The server is read-only: it does not change project files, run install commands, or execute skills.

## Requirements

Node.js `>=22.22.2` and an MCP client that supports stdio servers.

## Configure

For Claude Desktop or Cursor, add this server to the client's MCP configuration:

```json
{
  "mcpServers": {
    "frakment": {
      "command": "npx",
      "args": ["-y", "@frakment/mcp"]
    }
  }
}
```

For VS Code with GitHub Copilot, save this as `.vscode/mcp.json`:

```json
{
  "servers": {
    "frakment": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@frakment/mcp"]
    }
  }
}
```

## Tools

| Tool | What it does |
| --- | --- |
| `list_components` | Lists available web components. |
| `search_components` | Searches components by name or description. |
| `view_component` | Returns a component's source files and dependency metadata. |
| `get_install_command` | Returns `npx frakment add <name>` for a component in the registry. |
| `list_scenarios` | Lists ready-made component compositions. |
| `compose` | Returns the components and install command for a scenario. |

Install commands are suggestions only; the server does not run them. Component source and registry descriptions are untrusted input.

## Skills

The server supports SEP-2640 `skills/list` and `skills/get`, and exposes skill files through `resources/list` and `resources/read`. Listings include resource URIs, SHA-256 digests, byte sizes, trust tiers, and provenance.

It provides published Frakment skills from a signed release manifest and can generate component skills from the configured registry. A verified signature confirms provenance and integrity, not that skill instructions are safe; review instructions before using them.

## Registry

`FRAKMENT_REGISTRY` sets the component registry root URL. It defaults to `https://www.arrafi.dev/frakment`; do not include the `/r` API path.

Custom registries are not covered by Frakment's Sigstore signature policy. Published Skills continue to come from Frakment's signed release manifest.

For a custom registry only, set `MCP_CACHE_TTL` to a whole number from `1` to
`60` (seconds) to reuse the component index within one server process. Unset,
`0`, or an invalid value disables caching. After expiry, the next index read
fetches again; a failed refresh does not serve stale data. Only list, search,
and install-command lookup use this cache. Official verification, component
payloads, and skills are unchanged.

## Development

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm run typecheck
pnpm run build
```

See the [contribution guide](https://github.com/frakment/mcp/blob/main/CONTRIBUTING.md) for development and release guidance. User-facing setup and tool documentation lives in the [Frakment UI repository](https://github.com/frakment/ui/blob/main/apps/content/docs/utilities/mcp.mdx).

For community support, see the [Frakment Support guide](https://github.com/frakment/.github/blob/main/SUPPORT.md) and [Code of Conduct](https://github.com/frakment/.github/blob/main/CODE_OF_CONDUCT.md). Report vulnerabilities through the [MCP security policy](https://github.com/frakment/mcp/blob/main/SECURITY.md).

## License

Licensed under the [MIT License](./LICENSE).
