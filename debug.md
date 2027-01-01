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

## Adding an entry

Add a row with what went wrong, how it was found, the cause, the fix and the test that would catch it again. Use "None" if there is no test.
