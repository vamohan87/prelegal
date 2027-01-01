# Prelegal frontend

A Next.js app that drafts legal agreements: chat with the AI, check the preview, and
download the result as a PDF (via the browser's "Save as PDF"). Messages and
field values are sent to the server and on to the AI service. The server saves the conversation to the signed-in user's account until it restarts.

```bash
npm install
npm run dev     # http://localhost:3000; the chat needs the backend on port 8000
npm test
npm run lint
npm run build   # static files in out/, served by the backend
```

Requires Node.js 24.15 or later.

The Standard Terms are read from [`../templates`](../templates) and the field
definitions from [`../documents`](../documents) at build time. The Mutual NDA's
cover page wording is in `../documents/mutual-nda.json`;
keep it in step with `../templates/Mutual-NDA-coverpage.md`.
