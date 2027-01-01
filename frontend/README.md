# Prelegal frontend

A Next.js app that creates a Mutual NDA: fill in the form, check the preview, and
download the result as a PDF (via the browser's "Save as PDF"). Nothing is sent
to the server or saved.

```bash
npm install
npm run dev     # http://localhost:3000
npm test
npm run lint
npm run build   # static files in out/, served by the backend
```

Requires Node.js 24.15 or later.

The Standard Terms are read from [`../templates/Mutual-NDA.md`](../templates/Mutual-NDA.md)
at build time. The cover page wording lives in `src/components/NdaDocument.tsx`;
keep it in step with `../templates/Mutual-NDA-coverpage.md`.
