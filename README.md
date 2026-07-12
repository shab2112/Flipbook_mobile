<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy Flipify

This contains everything you need to run your app locally.

## Run Locally

**Prerequisites:** Node.js 20.19 or newer

1. Install dependencies:
   `npm ci`
2. Copy `.env.example` to `.env.local`.
3. Set `GEMINI_API_KEY` to a server-side Gemini API key.
4. Generate `APP_ACCESS_TOKEN` with `openssl rand -hex 32` and place it in `.env.local`.
5. Run the app:
   `npm run dev`

Enter the same `APP_ACCESS_TOKEN` in the app before uploading a file. The token is kept only in memory.

## Production

Run `npm run build`, then start the same-origin API and static server with `npm start`. Configure
`GEMINI_API_KEY` and `APP_ACCESS_TOKEN` as server environment variables. Never expose either value
through `VITE_*` variables or commit `.env.local`.
