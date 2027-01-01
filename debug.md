# Debug log

Issues and errors found while building Prelegal, and how each was resolved.

## PL-3: Mutual NDA creator (31 December 2026, [PR #4](https://github.com/vamohan87/prelegal/pull/4))

### Resolved

| # | Issue | Found by | Cause | Resolution | Regression test |
|---|---|---|---|---|---|
| 1 | Cover page cited Standard Terms 1.0, but the terms file is 1.1 | Reading the templates | Mismatch between the two template files | Updated the version and link in `templates/Mutual-NDA-coverpage.md` to 1.1 | None |
| 2 | Pull request could not be created from the command line (`command not found: gh`) | Running the command | GitHub CLI is not installed | Pushed with `git` and opened the PR through the GitHub MCP connector | Not applicable |
| 3 | Lint error `react-hooks/immutability` in `NdaCreator.tsx` | `npm run lint` | `document.title` was changed inside the component | Moved the code into a `printAs` function outside the component | `npm run lint` |
| 4 | Browser console showed a 404 error | Headless Chrome run | The default favicon was removed without a replacement | Added `frontend/src/app/icon.svg` | None |
| 5 | The unticked term option printed as `[number of years]`, looking like a missed field | Code review | The unticked option was given an empty value | Both options now show the entered number of years | `NdaCreator.test.tsx` |
| 6 | A year typed as two digits (such as 27) printed as 1927 | Code review | JavaScript reads years 0 to 99 as 1900 to 1999 | Years below 1000 are treated as blank and listed in the warning | `nda.test.ts` |
| 7 | Hint text was too faint to meet accessibility contrast (WCAG AA) | Code review | Grey `#6b7280` on a light grey background | Darkened to `#4b5563` | None |

### Open limitations

These are known gaps rather than observed errors.

- The real print window has not been tested. The test replaces it, and the checked PDF came from Chrome automation.
- The PDF was inspected before fixes 4 to 7 and not reopened afterwards.
- Safari, Firefox and real mobile devices have not been tested.
- Very long text and non-Latin names have not been tried in the PDF layout.
- The browser test script is not in the repo, and there is no CI.
- No accessibility audit, security review, coverage measurement or legal review has been done.
- The cover page wording exists in both `NdaDocument.tsx` and `templates/Mutual-NDA-coverpage.md`. Change both together.
- The build reads `../templates`, so it needs the whole repo, not just `frontend/`.

## PL-4: V1 foundation (1 January 2027, [PR #5](https://github.com/vamohan87/prelegal/pull/5))

### Resolved

| # | Issue | Found by | Cause | Resolution | Regression test |
|---|---|---|---|---|---|
| 1 | Static export would not work with the prototype's Next.js config | Reading the Next.js docs | `cacheComponents` and `partialPrefetching` are not supported with `output: "export"` | Removed both | `test_container.py` |
| 2 | Deprecation warning from the FastAPI test client | `uv run pytest` | Starlette now expects `httpx2` instead of `httpx` | Switched the dev dependency | None |
| 3 | First container test run was still building after 11 minutes | Watching the run | Probably a slow first download of the base images; not confirmed | Stopped it and rebuilt, which succeeded | None |
| 4 | Merging PR #5 locally failed with `could not read file '-'` | Running the command | `git merge` does not read a message from standard input with `-F -` | Passed the message with `-m` | Not applicable |

### Open limitations

- The Windows `.ps1` scripts have not been run; PowerShell was not available.
- The Linux scripts have only been run on macOS, through the shared `start.sh` and `stop.sh`.
- `npm run dev` had no way to reach the API (resolved in PL-5).
- There is still no CI, so no tests run automatically.

## PL-5: AI chat for the Mutual NDA (1 January 2027)

### Resolved

| # | Issue | Found by | Cause | Resolution | Regression test |
|---|---|---|---|---|---|
| 1 | A filled field could not be cleared through the chat | Code review | `null` and blank both mean "unchanged" | Added a `clear` list to the model's updates | `nda.test.ts`, `test_chat.py` |
| 2 | One empty reply from the model would make every later message fail | Code review | The reply is sent back as history, which rejects empty messages | Empty replies are replaced on the server | `test_chat.py` |

### Open limitations

- A field cannot be edited by hand; changes go through the chat.
- The chat and the draft are lost when the page is reloaded.
- No rate limit or authentication; the port is published on localhost only.
- The model's answers vary, and no automated test calls it. It was checked by hand in headless Chrome.
- If Cerebras is unavailable, OpenRouter may use another provider, which has not been tried.

## PL-6: All document types (1 January 2027)

### Resolved

| # | Issue | Found by | Cause | Resolution | Regression test |
|---|---|---|---|---|---|
| 1 | Sub-items "a." and "i." ran into the paragraph above, and DPA's showed raw HTML as a code block | Reading the templates | Markdown does not read letters as list markers | `renderTerms` turns them into list items that keep their letter | `documents.test.ts` |
| 2 | Live requests failed with 402 Payment Required after two turns | Calling the real model | With no `max_tokens`, OpenRouter reserves credit for the longest possible answer | Capped at 4000 tokens | `test_chat.py` |
| 3 | The model skipped up to 13 blanks the user had not asked to skip | Calling the real model | It filled the `skip` list with every blank | Prompt tightened; skips count only if the message has words such as "skip" | `test_chat.py` |
| 4 | Company names such as "Provider Co" and "please provide the state" were stored as values | Calling the real model | The model invented placeholders | Prompt forbids them; not enforced by code | None |
| 5 | The list of documents followed a reply that already named the closest one | Calling the real model | The model named it in the reply but left `document` null | The list is added only if no document is named | `test_chat.py` |
| 6 | Agreeing to an offered document did not always switch to it | Calling the real model | The model marked the "yes" as another unsupported request | Prompt rule added | None |
| 7 | Values already mentioned were lost when a document was chosen | Calling the real model | The second call did not know its fields were still empty | That call is told so | `test_chat.py` |
| 8 | The Pilot Agreement had no blank for fees, nor the Software License for support services | Code review | Neither is highlighted in its template | Added both fields | None |
| 9 | Pilot and SLA terms ask for an Order Form, but the generated page was only a "Cover Page" | Code review | One generic intro for all documents | Those cover pages say they are the Order Form | `DocumentCreator.test.tsx` |
| 10 | DPA, PSA and Design Partner attribution had no link to the source | Code review | Their templates state no address | Link to Common Paper's repository | `documents.test.ts` |
| 11 | Replies such as "TBD" or "next" did not skip a blank | Code review | Missing from the skip words | Added them | `test_chat.py` |

### Open limitations

- The model can still miss a value, invent one or repeat a question. Check the preview.
- Skip words are English only.
- Party details carry over by position, so a company can land in the wrong role; the reply says which it took.
- The field labels and questions in `documents/` and the generated cover pages have had no legal review.
- Of the 11 documents, only the NDA and DPA previews have been checked by eye in a browser.

## PL-7: Accounts, saved documents and polish (1 January 2027)

### Resolved

| # | Issue | Found by | Cause | Resolution | Regression test |
|---|---|---|---|---|---|
| 1 | The restart container test found two users where it expected one | `uv run pytest -m integration` | A new test step creates an account before it | The test no longer assumes it is the only user | `test_container.py` |
| 2 | Top bar buttons wrapped onto two lines on a phone-width screen | Headless Chrome screenshot | The navigation shared one row with the email | The navigation has its own row on narrow screens | None |
| 3 | A reply arriving after "New document" made "Open" show the wrong document | Code review | The replaced editor still reported its draft as the open one | Replies from a replaced editor are ignored | `App.test.tsx` |
| 4 | A reopened draft showed its old date, but the model was told today's date as the default | Code review | Only the preview used the saved date | The prompt's `$today` defaults use the date on show | `test_accounts.py` |

### Open limitations

- Accounts and saved documents are lost when the server restarts.
- No password reset, email verification or rate limit. The session cookie is not "Secure", as the app is served over plain HTTP.
- Two tabs editing one saved document overwrite each other's values. So does reopening a document before its pending reply has been saved.
- The page footer in the PDF needs a browser that supports `@page` margin boxes; the notice at the top of the document prints everywhere.

## Adding an entry

Add a row with what went wrong, how it was found, the cause, the fix and the test that would catch it again. Use "None" if there is no test.
