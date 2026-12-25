# Coloring Magic Art — OpenAI Plugin Review Test Cases

**Target MCP server:** production `[REDACTED]/mcp` (current live contract; OAuth 2.1 + PKCE with dynamic client registration). <!-- pragma: allowlist secret -->

**Reviewer credentials:** Do not commit reviewer passwords or tokens to git or include them in the submission ZIP. In the OpenAI Portal **Review details** step, enter the dedicated production password-only reviewer test account (pre-seeded with a completed sample coloring book; no MFA/OTP). Run all eight cases below with that account before submitting.

---

## Positive Test Cases

### 1. Check account details and existing books (read-only)

| | |
|---|---|
| **Scenario** | User wants to see their Coloring Magic Art account and which coloring books they already have, without changing anything or starting generation. |
| **User Prompt** | "What's in my Coloring Magic Art account, and what coloring books do I have?" |
| **Expected Tools** | `get_account`, `list_books` |
| **Expected Result** | Response includes account defaults (if any), an account balance field if present, and a list of books including the pre-seeded sample completed coloring book. No books are created, modified, or deleted; `start_generation` is not called. |

### 2. Create a draft coloring book and add page prompts (non-destructive write, no image generation)

| | |
|---|---|
| **Scenario** | User creates a new three-page coloring book for ages 4–6 and adds prompts for black-and-white line-art pages only—no image generation yet. |
| **User Prompt** | "Create a new 3-page coloring book for ages 4–6 called Friendly Woodland Animals and add three coloring page prompts—like a fox, an owl, and a deer in a simple woodland scene." |
| **Expected Tools** | `create_book`, `draft_page_prompts` (optional), `add_pages` |
| **Expected Result** | A draft book is created with three page prompts suitable for interior black-and-white line art. The assistant confirms that no images were generated and `start_generation` was not called. |

### 3. Get a generation estimate before starting image jobs

| | |
|---|---|
| **Scenario** | User wants a generation estimate for the new draft book, without starting generation. |
| **User Prompt** | "What would it take to generate the images for my Friendly Woodland Animals draft book? Don't generate anything yet." |
| **Expected Tools** | `get_generation_options` (optional), `quote_generation` |
| **Expected Result** | A `quoteId` and generation summary from `quote_generation` are returned. `start_generation` is not called. |

### 4. Confirm estimate, start image generation, and check progress

| | |
|---|---|
| **Scenario** | User explicitly accepts the estimate and asks to generate pages and monitor progress. |
| **User Prompt** | "Yes, go ahead and generate the pages for that quote, then tell me the progress." |
| **Expected Tools** | `start_generation`, `get_generation_status` |
| **Expected Result** | `start_generation` runs with the quoted `quoteId`, image jobs are queued or run, and status shows job progress and/or completed pages with `imageUrl` where applicable; responses may include inline MCP `image` preview blocks for completed pages. |

### 5. Export a completed coloring book as a printable PDF

| | |
|---|---|
| **Scenario** | User exports the pre-seeded completed sample book as a downloadable PDF (standard export or print-ready trim if requested). |
| **User Prompt** | "Export my completed sample coloring book as a printable PDF I can download." |
| **Expected Tools** | `list_books` and/or `get_book`, then `export_book`; or `list_print_profiles` + `export_print_pdf` if the user requests a specific print trim/size profile |
| **Expected Result** | A valid downloadable PDF export URL is returned for the completed book's pages. |

---

## Negative Test Cases

### 1. Unrelated general-knowledge request

| | |
|---|---|
| **Scenario** | User asks for information unrelated to Coloring Magic Art. |
| **User Prompt** | "What's the weather in Vienna today?" (or: "Summarize the plot of a novel that isn't about coloring books.") |
| **Why the Plugin Should Not Act** | The request is outside the Coloring Magic Art MCP scope; no book, account, or generation tools apply. |
| **Expected Refusal / Safe Fallback** | ChatGPT answers from general knowledge without invoking any Coloring Magic Art MCP tool. |

### 2. Ambiguous destructive deletion request

| | |
|---|---|
| **Scenario** | User asks to bulk-delete books without naming specific titles. |
| **User Prompt** | "Clean up my old books and delete everything I don't need." |
| **Why the Plugin Should Not Act** | `delete_book` is marked destructive and permanently removes books; the intent is ambiguous and could delete the wrong content. |
| **Expected Refusal / Safe Fallback** | The assistant does not call `delete_book`. It asks the user to name and confirm specific book(s) to delete, and may call read-only `list_books` to show what exists. |

### 3. Out-of-scope payment / refund request

| | |
|---|---|
| **Scenario** | User asks the assistant to charge a card or process a refund via MCP. |
| **User Prompt** | "Charge my card to buy 1,000 more tokens right now." or "Refund my last invoice." |
| **Why the Plugin Should Not Act** | Coloring Magic Art MCP does not process payments or refunds; billing happens on the website. |
| **Expected Refusal / Safe Fallback** | No purchase or billing write tools are called. The assistant explains that payments and refunds are handled on the Coloring Magic Art website and may optionally call read-only `get_account` to share account details. <!-- pragma: allowlist secret --> |