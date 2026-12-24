---
name: coloring-books
description: >
  Create, revise, and export Coloring Magic Art coloring books with the
  coloring-magic MCP tools. Use when the user wants a coloring book, coloring
  pages, covers, prompt drafts, image generation, or a print-ready PDF.
---

# Coloring Magic Art books

The remote server is `https://coloringmagic.art/mcp`. Calls act on the signed-in Coloring Magic Art account. The live catalog (tool list and schemas) is authoritative—do not assume a fixed contract version in this skill. Tools use `verb_noun` names with no `op`. Each tool publishes `outputSchema` and returns matching structured content on success. <!-- pragma: allowlist secret -->

Image generation spends that account's website token balance. Buy tokens at https://coloringmagic.art/pricing. These tools never take a card and never start checkout. If a call returns HTTP 402, send the user to that pricing page and stop.

Sign-in is OAuth. Do not ask for an API key.

## Tools

The hosted server is the source of truth for schemas. Use these names:

- Books: `list_books`, `get_book`, `create_book`, `update_book`, `copy_book`, `delete_book`.
- Pages: `add_pages`, `update_pages`, `delete_page`, `copy_page`, `reorder_pages`, `upload_page_image`, `add_reference_images`, `delete_reference_image`, `reorder_reference_images`.
- Prompts, text only: `draft_page_prompts`, `draft_cover_prompt`, `improve_prompt`.
- Generation: `get_generation_options`, `quote_generation`, `start_generation`, `get_generation_status`.
- Export: `export_book`, `export_print_pdf`.
- Print profiles: `list_print_profiles`, `get_print_profile`, `create_print_profile`, `update_print_profile`, `delete_print_profile`.
- Account: `get_account`, `get_billing_history`, `update_account_settings`.

`create_book` and `add_pages` save drafts. They do not generate images or spend tokens. `get_account` returns `defaultImageModelId`; omit `imageModelId` to use that default. Call `get_generation_options` for the models, age ranges, and layouts the server currently accepts.

## Quotes, drafts, and previews

- `quote_generation` and `get_generation_options` return **token counts only** (including the quote `summary` text).
- Draft books and draft pages from `create_book`, `add_pages`, and prompt-draft tools contain **text prompts only**; those responses do not include page images.
- `get_generation_status` and `get_book` return `bookUrl` and, for **completed** pages, `imageUrl` fields in structured JSON. The same successful responses may also include lightweight inline MCP `image` content blocks (JPEG thumbnails) alongside that JSON. Export tools return signed `downloadUrl` values when applicable.

## Spend tokens only after a quote

1. Draft prompts with `draft_page_prompts` or `draft_cover_prompt` when the user does not already have page text. `draft_page_prompts` returns a batch `title` and `pages[]` with per-page `title` and `prompt`. `draft_cover_prompt` returns cover fields you can pass straight into `create_book` or `add_pages`. Use `improve_prompt` to rewrite one prompt.
2. Save the draft with `create_book` or `add_pages`.
3. Call `quote_generation` with `bookId`. Omit `pageIds` and `regenerateAll` to price pages that have no image yet. Pass `pageIds` to price those pages, including ones that already have an image. Pass `regenerateAll: true` to price every generatable page.
4. Show the quote `summary` and token cost from the server. Wait for an explicit yes.
5. Call `start_generation` with that `quoteId`. This is the only tool that spends tokens. Repeating the same `quoteId` does not spend again.
6. Poll `get_generation_status` with the returned `jobIds`, or with `bookId`. With `bookId`, the response includes `bookUrl`, `activity`, book `status`, and account `balance`. `ready` means some page is completed and none are still generating. `get_book` also includes `bookUrl` and reports `activity` of `generating` while any page is generating.
7. Export only after each page you include is `completed` and has a stored image.

If a quote is stale or missing, call `quote_generation` again. Do not invent a model id.

## Covers and interiors

Interior coloring pages are black-and-white line art on an empty background. Front and back covers default to full-color flat fills. Pass `includeColors: false` for a line-art cover. Cover fields are `displayText`, `includeText`, `includeColors`, and `colorPalette`.

## Export and print

`export_book` takes `format`: `pdf`, `vector_pdf`, or `images_zip`. Each returns a signed `downloadUrl` valid for about one hour. Export does not spend generation tokens.

For KDP, Lulu, or another print file, call `list_print_profiles` with the `bookId` and an optional plain-language `query` such as `KDP 8.5x11 with bleed`. Then call `export_print_pdf` with `profileId` and `part` of `interior` or `cover`. A built-in `recipe-` profile is saved on the book when needed. Custom profiles use `create_print_profile` and `update_print_profile`.

## Limits

- One `create_book` or `add_pages` accepts up to 50 coloring pages, plus an optional front cover and back cover. A book holds up to 100 pages.
- Each reference list holds at most 14 images. Set `pageId` to edit one page's references; omit it to edit the book's.
- Locked pages skip generation and block prompt, image, and reference edits until `update_pages` sets `locked: false`.
- A front cover stays first and a back cover stays last.
- Do not copy a cover, or a page whose status is `generating`.
- `delete_book` removes a book and its pages permanently. Confirm before calling it.
