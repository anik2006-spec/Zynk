# ZYNK

Feel beyond sound — a mood-based music recommender built with vanilla JavaScript, Groq AI, Spotify Web API, and Firebase Auth.

Pick a mood preset or type whatever you're feeling, and ZYNK generates 6 matching tracks with album artwork, duration, a short reason for each pick, and direct Spotify links.

**Live App:** [zynk-woad.vercel.app](https://zynk-woad.vercel.app/)

---

## What it does

- **Google Sign-In**: Firebase Authentication (`v10.12.0`) gates the app behind a login screen and displays your profile in the navbar.
- **Mood-to-Playlist Generation**: Calls Groq's chat completions API with automatic fallback across multiple models (`llama-3.3-70b-versatile`, `llama-3.1-8b-instant`, `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`) and live `/v1/models` discovery if any preset model is retired.
- **Spotify Track Matching**: Uses Spotify's Client Credentials flow to match each recommended song to its real Spotify track URL, album cover, and duration (falling back to a Spotify search link if a track isn't found).
- **Dynamic Stage UI**: Dual-row artist marquee on the login screen and a vertical multi-column artist gallery + mood-reactive ambient glow inside the app, powered by Spotify artist portraits cached in `sessionStorage`.
- **Installable PWA**: Includes `manifest.json` and a lightweight network-passthrough `sw.js` so it can be installed as a standalone app from Chrome or Safari over HTTPS.

---

## Project structure

```text
Zynk/
├── index.html             # Login screen, app shell, and PWA meta tags
├── style.css              # Dark glass UI, mood themes, and animations
├── app.js                 # Groq prompts, JSON recovery, Spotify search, DOM rendering
├── auth.js                # Firebase Google Sign-In & auth state listener
├── dev-server.js          # Zero-dependency local Node server + /api proxy runner
├── config.js              # Local API keys (gitignored)
├── inject-config.js       # Optional global key placeholders
├── manifest.json          # PWA manifest
├── sw.js                  # Minimal service worker for installability
├── vercel.json            # Vercel config (cleanUrls)
├── zynk-logo.jpg          # App icon / logo
└── api/
    ├── groq.js            # Vercel serverless proxy for Groq API
    └── spotify-token.js   # Vercel serverless proxy for Spotify Client Credentials
```

---

## Running locally

You only need **Node.js** (v18+ for built-in `fetch`). No `npm install` is required.

1. **Clone the repo**
   ```bash
   git clone https://github.com/anik2006-spec/Zynk.git
   cd Zynk
   ```

2. **Create `config.js` in the project root** (gitignored):
   ```js
   const CONFIG = {
     groqKey: "gsk_your_groq_api_key",
     spotifyClientId: "your_spotify_client_id",
     spotifyClientSecret: "your_spotify_client_secret"
   };
   ```
   - Get a Groq key at [console.groq.com/keys](https://console.groq.com/keys)
   - Create an app for Spotify credentials at [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard)

3. **Start the local dev server**
   ```bash
   node dev-server.js
   ```
   Open `http://localhost:5500` in your browser.

   > **Why `dev-server.js` instead of opening `index.html` directly?**
   > Firebase Auth requires `http://localhost` or `https://`, and running `/api/spotify-token` through Node avoids browser CORS issues on Spotify's token endpoint while disabling stale JS caching (`Cache-Control: no-store`).

---

## Deploying on Vercel

In production, `config.js` is not deployed—instead, `app.js` automatically routes requests through `/api/groq` and `/api/spotify-token` so API secrets stay server-side.

1. Import `anik2006-spec/Zynk` in Vercel (Framework Preset: **Other**, default build & output settings).
2. Add these **Environment Variables** in Vercel Project Settings:
   - `GROQ_KEY`
   - `SPOTIFY_CLIENT_ID`
   - `SPOTIFY_CLIENT_SECRET`
3. Deploy, then add your `.vercel.app` domain under **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In works on desktop and mobile.

---

## Implementation notes

- **JSON recovery**: LLMs occasionally wrap JSON in markdown/thinking tags or truncate mid-string, so `parseSongsJson()` in `app.js` strips extra wrappers, recovers complete song objects before a broken tail, and triggers fallback to the next model if parsing still fails.
- **No-cache service worker**: `sw.js` intentionally avoids caching API responses or scripts so updates deployed to Vercel show up right away while still allowing Chrome/Safari PWA installation.

---

## Author

Anik Paul — [github.com/anik2006-spec](https://github.com/anik2006-spec)
