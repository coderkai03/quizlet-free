# Quizlet Importer Service

Fetches Quizlet flashcard and test page URLs via Selenium (headless Chrome) and returns page HTML. The Next.js app calls this service and then parses the HTML; no Selenium runs on Vercel.

## Requirements

- Node.js 18+
- Chrome (or Chromium) and ChromeDriver installed and on `PATH`, or use a Docker image that includes them.

## Install and run

```bash
cd importer-service
npm install
npm start
```

Runs on port 3001 by default. Set `PORT` to override.

## Endpoints

- **POST /fetch**  
  Body: `{ "flashcardsUrl": "https://...", "testUrl": "https://..." }` (testUrl optional).  
  Returns: `{ "flashcardsHtml": "...", "testHtml": "..." }` or 502 with `{ "error", "message" }`.

- **GET /health**  
  Returns `ok`.

## Deploy

Run on a long-running host (e.g. Railway, Render, Fly, or a VM). Ensure Chrome/ChromeDriver are available (e.g. use a Dockerfile that installs them). Set the importer base URL in the Next.js app as `IMPORTER_SERVICE_URL`.
