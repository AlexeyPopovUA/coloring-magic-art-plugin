# Coloring Magic Art (Gemini CLI extension)

Remote MCP at `https://coloringmagic.art/mcp`. Calls use the signed-in Coloring Magic Art account. The live server catalog is authoritative for tool names, schemas, and descriptions—do not pin a contract semver in this repo. <!-- pragma: allowlist secret -->

Sign-in is OAuth (Gemini CLI discovers auth on `401`). Do not ask for API keys.

## Workflow

1. **Draft** — `create_book` and `add_pages` save text prompts only; they do not generate images or spend tokens. Use `draft_page_prompts`, `draft_cover_prompt`, or `improve_prompt` when the user needs page or cover copy first.
2. **Quote** — Call `quote_generation` with `bookId`. Show the quote `summary` and token cost from the server; wait for explicit confirmation before generating.
3. **Generate** — `start_generation` with the returned `quoteId` is the only tool that spends account tokens. Poll `get_generation_status` (by `jobIds` or `bookId`) until pages are `completed`.
4. **Preview** — `get_book` and `get_generation_status` return `bookUrl` and `imageUrl` for completed pages; responses may include inline MCP image previews.
5. **Export** — After pages are `completed`, use `export_book` (`pdf`, `vector_pdf`, or `images_zip`) or `export_print_pdf` with a profile from `list_print_profiles`. Exports return signed `downloadUrl` values; export does not spend generation tokens.

HTTP **402** means insufficient token balance—direct the user to top up on the Coloring Magic Art website. These tools never take payment cards or start checkout.

## Tool groups

- **Books:** `list_books`, `get_book`, `create_book`, `update_book`, `copy_book`, `delete_book`
- **Pages:** `add_pages`, `update_pages`, `delete_page`, `copy_page`, `reorder_pages`, `upload_page_image`, `add_reference_images`, `delete_reference_image`, `reorder_reference_images`
- **Prompts (text only):** `draft_page_prompts`, `draft_cover_prompt`, `improve_prompt`
- **Generation:** `get_generation_options`, `quote_generation`, `start_generation`, `get_generation_status`
- **Export:** `export_book`, `export_print_pdf`
- **Print profiles:** `list_print_profiles`, `get_print_profile`, `create_print_profile`, `update_print_profile`, `delete_print_profile`
- **Account:** `get_account`, `get_billing_history`, `update_account_settings`

Interior pages are black-and-white line art; covers default to full color (use line-art covers when the user omits full-color fills). Confirm before `delete_book` or bulk destructive edits.

For deeper guidance, see `skills/coloring-books/SKILL.md` in this repository.