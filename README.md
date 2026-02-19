# Codex Desk

Desktop app (Electron + TypeScript) with a secure backend proxy for OpenAI. The app never stores your API key locally; all requests go through the backend.

## Structure
- `app/` Electron desktop UI
- `server/` Backend proxy + storage

## Quick start

### 1) Backend
```bash
cd server
cp .env.example .env
# edit .env and set OPENAI_API_KEY
npm install
npm run dev
```

### 2) Desktop app
```bash
cd app
npm install
npm run dev
```

The app connects to `http://localhost:8787` by default.

## Notes
- History, agents, tasks, and shortcuts are stored in `server/data` (JSON files).
- Uploaded files go to `server/uploads`.
