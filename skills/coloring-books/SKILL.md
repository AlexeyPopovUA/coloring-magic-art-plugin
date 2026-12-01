---
name: coloring-books
description: >
  Create, revise, and export Coloring Magic Art coloring books with the
  coloring-magic MCP tools. Use when the user wants a coloring book, coloring
  pages, covers, prompt drafts, image generation, or a print-ready PDF.
---

# Coloring Magic Art books

The remote server is `https://coloringmagic.art/mcp`. Calls act on the signed-in Coloring Magic Art account.

Image generation spends that account's website token balance. Buy tokens at https://coloringmagic.art/pricing. These tools never take a card and never start checkout. If a call returns HTTP 402, send the user to that pricing page and stop.

Sign-in is OAuth. Do not ask for an API key.

## Tools

- `account` reads balance, billing history, and saved defaults. `get` returns `defaultImageModelId`, which `generate` uses when `imageModelId` is omitted. `update_settings` saves defaults; a null model restores the product default.
- `prompts` drafts or rewrites page and cover text (`batch`, `inspire`, `improve`, `front_cover`, `back_cover`, `analyze`, `sync`). It does not spend image tokens and does not add pages to a book.
- `books` lists, gets, creates, updates, copies, or deletes books (up to 100 pages). Change a book's title, layout, age, or model with `update`. `list` is summaries only.
- `pages` adds, updates, removes, reorders, clones, locks, or uploads pages, and manages reference images, on a book that already exists.
- `generate` prices work (`quote`), spends tokens (`start`), lists choices (`options`), and polls jobs (`status`).
- `export` downloads completed pages that already have a stored image: `pdf` (raster), `vector_pdf`, or `images_zip`. Each returns a signed `downloadUrl` valid for about one hour. Export does not spend generation tokens.

## Spend tokens only after a quote

1. Draft prompts with `prompts` when the user does not already have page text.
2. Call `generate` with `quote`.
   - `plan` prices a new book.
   - `append` prices pages or covers that are about to be added.
   - `book` prices pages that already exist, for regeneration.
3. Show what will be generated and the token cost. Wait for an explicit yes.
4. Pass that quote's `confirmToken` and `locked` object through unchanged.
   - New book: `books` `create` with `startGeneration`.
   - New pages on an existing book: `pages` `add` with `startGeneration`.
   - Later regeneration: `generate` `start`.
5. Poll `generate` `status` with the returned job ids, or with `bookId`. `ready` means some page is completed and none are still generating. `books` `get` reports `activity` of `generating` while any page is generating.
6. Export only after each page you include is `completed` and has a stored image.

Omit `imageModelId` to use the account default from `account` `get`. Call `generate` `options` for the models, age ranges, and layouts the server currently accepts. Do not invent a model id.

## Limits

- One `books` `create` or `pages` `add` accepts up to 50 coloring pages, plus an optional front cover and back cover.
- Each reference list holds at most 14 images. Set `pageId` to edit one page's references; omit it to edit the book's.
- Locked pages skip batch regenerate and block prompt, image, and reference edits until they are unlocked.
- A front cover stays first and a back cover stays last.
- Do not clone a cover, or a page whose status is `generating`.
- `books` `delete` removes a book and its pages permanently. Confirm before calling it.
