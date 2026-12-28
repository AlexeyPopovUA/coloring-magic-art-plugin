# Coloring Magic Art

Cursor and Grok plugin for the [Coloring Magic Art](https://coloringmagic.art) remote MCP server.

Coloring Magic Art makes coloring books with AI. Start from one idea, a photo, or a character sheet, generate coloring pages and covers, and export print-ready PDFs. This repository is the open-source plugin package. It does not host the server and it does not contain API keys.

The only server URL is `https://coloringmagic.art/mcp` ([registry name `art.coloringmagic/coloring-magic-art`](https://registry.modelcontextprotocol.io/v0.1/servers/art.coloringmagic%2Fcoloring-magic-art/versions/latest)). Product guide: [MCP server for coloring books](https://coloringmagic.art/article/coloring-magic-art-mcp-server).

## Plugin layout

This is a single Cursor plugin at the repository root (no `.cursor-plugin/marketplace.json`).

```text
.cursor-plugin/plugin.json   Cursor plugin manifest
mcp.json                     Remote MCP server (Cursor: type http)
openai/plugin.json           OpenAI Agent Plugins manifest (Portal submission)
openai/mcp.json              Same MCP endpoint (OpenAI: streamable-http + OAuth DCR)
openai/review-test-cases.md  Human-readable review scenarios for the Portal
gemini-extension.json       Gemini CLI Extensions Gallery manifest
GEMINI.md                    Gemini CLI extension context
scripts/validate.mjs         Manifest and asset checks (npm run validate)
skills/coloring-books/       How to quote, generate, and export
assets/logo.png              Color brand mark, manifest logo
assets/logo.svg              Same mark, standalone SVG
assets/logo-plate.png        1024 plate for marketplace forms
assets/logo-plate.svg        Same plate, standalone SVG
assets/logo-mono.png         Monochrome composer icon (OpenAI manifest)
assets/logo-mono-dark.png    Monochrome composer icon for dark UI
assets/logo-mono.svg         Monochrome registry icon
assets/logo-mono-dark.svg    Monochrome registry icon for dark UI
```

For OpenAI Portal uploads, package `openai/plugin.json`, `openai/mcp.json`, and the `assets/` icons referenced by `./assets/...` in `openai/plugin.json` at the ZIP root (same relative paths as in this repository).

`assets/logo.png` is the color brand mark from `apps/web/public/logo.png` in the website repo, also served at `/logo.png` (butterfly, page, and yellow pencil). The manifest `logo` field points at this file. Cursor's plugin docs ask for a committed logo path and do not ask for a background plate.

`assets/logo-plate.png` is that same mark, centered with padding on the homepage background `#f9f6ef` (`oklch(0.973 0.01 84)` on `.home-draft` in `apps/web/app/globals.css`). The plate is 1024×1024 and opaque. Use that file for the Grok marketplace logo URL. `assets/logo-mono.svg` and `assets/logo-mono-dark.svg` keep the monochrome registry icons, along with the matching PNG files.

## MCP server

```json
{
  "mcpServers": {
    "coloring-magic": {
      "type": "http",
      "url": "https://coloringmagic.art/mcp"
    }
  }
}
```

`type: http` is the remote transport used by Cursor marketplace plugins. The server speaks streamable HTTP. There is no API key, header, or client secret in this file. Cursor registers an OAuth client itself and prompts for sign-in.

The hosted server is the source of truth for the MCP contract version, tool names, schemas, and tool descriptions. It exposes `verb_noun` tools with no `op`. Each tool advertises an MCP `outputSchema`; successful responses include matching structured content alongside the JSON text body. This plugin repo does not pin a contract semver—when the server ships a new contract version, clients pick it up from the live catalog without a plugin release.

`quote_generation` and `get_generation_options` return generation summaries from the server. Draft book and prompt tools return text prompts without images. `get_generation_status` and `get_book` return `imageUrl` and `bookUrl` for completed pages and may attach lightweight inline MCP `image` preview blocks in the same response. Export tools return signed `downloadUrl` values when applicable.

| Group | Tools |
| --- | --- |
| Books | `list_books`, `get_book`, `create_book`, `update_book`, `copy_book`, `delete_book` |
| Pages | `add_pages`, `update_pages`, `delete_page`, `copy_page`, `reorder_pages`, `upload_page_image`, `add_reference_images`, `delete_reference_image`, `reorder_reference_images` |
| Prompts | `draft_page_prompts`, `draft_cover_prompt`, `improve_prompt` |
| Generation | `get_generation_options`, `quote_generation`, `start_generation`, `get_generation_status` |
| Export | `export_book`, `export_print_pdf` |
| Print profiles | `list_print_profiles`, `get_print_profile`, `create_print_profile`, `update_print_profile`, `delete_print_profile` |
| Account | `get_account`, `get_billing_history`, `update_account_settings` |

`create_book` and `add_pages` save drafts. They do not generate images. Image generation uses the signed-in Coloring Magic Art account on the website. The MCP tools never take a card and never start checkout. A 402 response means generation cannot start until the account is topped up on the website.

Call `quote_generation` first, show the generation summary from the server, and continue only after the user accepts. Then call `start_generation` with the returned `quoteId`. Export a page only after its status is `completed`.

## Install in Cursor

After this plugin is listed, open **Customize** in the sidebar, search for **Coloring Magic Art**, choose **Install**, and finish the sign-in prompt.

To load this repository before it is listed, copy it to `~/.cursor/plugins/local/coloring-magic-art` (a symlink that points outside that folder is ignored), then reload the window. Confirm the plugin under **Customize**.

To add the server without the plugin package, use the configuration from the [product guide](https://coloringmagic.art/article/coloring-magic-art-mcp-server):

```json
{
  "mcpServers": {
    "coloring-magic": {
      "url": "https://coloringmagic.art/mcp"
    }
  }
}
```

Submit the public repository at [cursor.com/marketplace/publish](https://cursor.com/marketplace/publish).

## Install in Grok

The same package is what you submit for Grok Bot and Cursor at [grok.com/marketplace/submit-a-plugin](https://grok.com/marketplace/submit-a-plugin). Grok itself is marked coming soon on that form.

Use either the MCP URL `https://coloringmagic.art/mcp` or this GitHub repository. After the listing is approved, install **Coloring Magic Art** from the marketplace and complete the same OAuth prompt. Until then, add `https://coloringmagic.art/mcp` as a remote MCP server in the client.

## Install in Gemini CLI

Install the extension from this repository (includes `GEMINI.md` context and the remote MCP server):

```bash
gemini extensions install https://github.com/AlexeyPopovUA/coloring-magic-art-plugin
```

Complete the OAuth sign-in when the CLI connects to the same `[REDACTED]/mcp` endpoint. The extension manifest uses Streamable HTTP (`type: "http"`); the CLI discovers OAuth on `401` automatically. <!-- pragma: allowlist secret -->

## Authentication

The server requires OAuth. An unauthenticated request returns `401` with a `WWW-Authenticate` header that points at the protected-resource metadata.

- Resource: `https://coloringmagic.art/mcp`
- Metadata: [https://coloringmagic.art/.well-known/oauth-protected-resource](https://coloringmagic.art/.well-known/oauth-protected-resource)
- Authorization server: [https://coloringmagic.art/.well-known/oauth-authorization-server](https://coloringmagic.art/.well-known/oauth-authorization-server)
- Dynamic client registration: `https://coloringmagic.art/oauth/register`
- Scope: `mcp`
- Grant: authorization code with PKCE (`S256`), plus refresh tokens
- Client type: public (`token_endpoint_auth_method` `none`)

The client opens a browser. Sign in to Coloring Magic Art with Google or email and approve access. The client stores the token. No client id or client secret is checked into this repository, and none has to be pasted into Cursor or Grok.

## Privacy, terms, and support

Use of Coloring Magic Art, including this MCP server, follows the [Terms of Service](https://coloringmagic.art/legal/terms) and the [Privacy Policy](https://coloringmagic.art/legal/privacy). Every policy is listed at [https://coloringmagic.art/legal](https://coloringmagic.art/legal).

Support: [support@coloringmagic.art](mailto:support@coloringmagic.art)

The logo files are the official Coloring Magic Art icons, committed so a marketplace can display the product mark. The [MIT license](LICENSE) covers this plugin package.

## Development

GitHub Actions (Node 24) validates `.cursor-plugin/plugin.json` with Ajv against `schemas/cursor-plugin.schema.json`, a snapshot of the [Cursor plugin manifest schema](https://github.com/cursor/plugins/blob/main/schemas/plugin.schema.json). It also checks `gemini-extension.json`, that `mcp.json` and `openai/mcp.json` point at the public server and contain no credentials, and that `openai/plugin.json` matches the OpenAI Agent Plugins manifest shape and references committed `assets/` icons.

MCP contract semver is owned by the hosted server, not this repository. Bump the plugin only when manifests, skills, or review docs need a product change—not for server-only contract version bumps.

```bash
npm ci
npm run validate
```
