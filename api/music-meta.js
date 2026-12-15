// Vercel serverless function (and dev-server.js handler) for resilient
// artist portrait + track metadata lookup with caching, 429 circuit-breaking,
// and Deezer / Wikipedia / iTunes fallbacks.

const DEFAULT_ARTISTS = [
  "Taylor Swift",
  "Justin Bieber",
  "The Weeknd",
  "Billie Eilish",
  "SZA",
  "Dua Lipa",
  "Ariana Grande",
  "Lana Del Rey",
  "Coldplay",
  "Drake"
];

const artistCache = new Map(); // nameLower -> { url, expiresAt }
const trackCache = new Map();  // key -> { data, expiresAt }

let spotifyToken = "";
let spotifyTokenExpiresAt = 0;
let spotifyCooldownUntil = 0;

function getQueryParam(req, key) {
  if (req.query && req.query[key] !== undefined) {
    return String(req.query[key]);
  }
  try {
    const url = new URL(req.url || "/", "http://localhost");
    return url.searchParams.get(key) || "";
  } catch {
    return "";
  }
}

function formatDuration(ms) {
  if (!ms || Number.isNaN(Number(ms))) return "";
  const totalSec = Math.floor(Number(ms) / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return mins + ":" + (secs < 10 ? "0" : "") + secs;
}

function cleanArtistQuery(artist) {
  return String(artist || "")
    .replace(/\b(ft\.|feat\.|featuring|with|x)\b.*/gi, "")
    .replace(/[,&]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function getSpotifyToken() {
  if (spotifyToken && Date.now() < spotifyTokenExpiresAt) {
    return spotifyToken;
  }

  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!clientId || !clientSecret) return "";

  const credentials = Buffer.from(clientId + ":" + clientSecret).toString("base64");
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + credentials,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: "grant_type=client_credentials"
  });

  if (!response.ok) return "";
  const data = await response.json();
  if (!data || !data.access_token) return "";

  spotifyToken = data.access_token;
  const expiresInSec = Number(data.expires_in) || 3600;
  spotifyTokenExpiresAt = Date.now() + Math.max(expiresInSec - 60, 60) * 1000;
  return spotifyToken;
}

function noteSpotifyRateLimit(response) {
  const retryHeader = Number(response.headers.get("retry-after"));
  const waitSec = Number.isFinite(retryHeader) && retryHeader > 0
    ? Math.min(Math.max(retryHeader, 60), 21600)
    : 300;
  spotifyCooldownUntil = Date.now() + waitSec * 1000;
}

async function fetchArtistFromDeezer(name) {
  try {
    const response = await fetch(
      "https://api.deezer.com/search/artist?q=" + encodeURIComponent(name) + "&limit=3"
    );
    if (!response.ok) return "";
    const data = await response.json();
    const list = Array.isArray(data.data) ? data.data : [];
    const target = name.toLowerCase();
    const match = list.find((a) => a && a.name && a.name.toLowerCase() === target) || list[0];
    return (match && (match.picture_big || match.picture_medium || match.picture_xl)) || "";
  } catch {
    return "";
  }
}

async function fetchArtistFromWikipedia(name) {
  try {
    const slug = encodeURIComponent(name.trim().replace(/\s+/g, "_"));
    const response = await fetch("https://en.wikipedia.org/api/rest_v1/page/summary/" + slug, {
      headers: { "User-Agent": "ZYNK-Music-App/1.0" }
    });
    if (!response.ok) return "";
    const data = await response.json();
    return (data && data.thumbnail && data.thumbnail.source) || "";
  } catch {
    return "";
  }
}

async function resolveArtistPortrait(name) {
  const key = name.toLowerCase().trim();
  const cached = artistCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url;
  }

  let url = await fetchArtistFromDeezer(name);
  if (!url) {
    url = await fetchArtistFromWikipedia(name);
  }

  if (url) {
    artistCache.set(key, { url, expiresAt: Date.now() + 24 * 60 * 60 * 1000 });
  }
  return url;
}

async function searchTrackSpotify(title, artist) {
  if (Date.now() < spotifyCooldownUntil) return null;

  let token = await getSpotifyToken();
  if (!token) return null;

  const cleanArtist = cleanArtistQuery(artist);
  const query = (title + " " + cleanArtist).trim();
  if (!query) return null;

  let response = await fetch(
    "https://api.spotify.com/v1/search?q=" + encodeURIComponent(query) + "&type=track&limit=3",
    { headers: { Authorization: "Bearer " + token } }
  );

  if (response.status === 401) {
    spotifyToken = "";
    spotifyTokenExpiresAt = 0;
    token = await getSpotifyToken();
    if (!token) return null;
    response = await fetch(
      "https://api.spotify.com/v1/search?q=" + encodeURIComponent(query) + "&type=track&limit=3",
      { headers: { Authorization: "Bearer " + token } }
    );
  }

  if (response.status === 429) {
    noteSpotifyRateLimit(response);
    return null;
  }

  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  const items = (data.tracks && data.tracks.items) || [];
  const targetArtist = cleanArtist.toLowerCase();
  const track =
    items.find((t) =>
      (t.artists || []).some((a) => {
        const name = String(a.name || "").toLowerCase();
        return targetArtist && (name.includes(targetArtist) || targetArtist.includes(name));
      })
    ) || items[0];

  if (track && track.external_urls && track.external_urls.spotify) {
    const images = track.album && track.album.images;
    const coverUrl =
      (images && images[1] && images[1].url) ||
      (images && images[0] && images[0].url) ||
      "";
    return {
      url: track.external_urls.spotify,
      coverUrl,
      duration: formatDuration(track.duration_ms),
      source: "spotify"
    };
  }

  return null;
}

async function searchTrackItunes(title, artist) {
  const cleanArtist = cleanArtistQuery(artist);
  const query = (title + " " + cleanArtist).trim();
  if (!query) return null;

  try {
    const response = await fetch(
      "https://itunes.apple.com/search?term=" + encodeURIComponent(query) + "&media=music&entity=song&limit=5"
    );
    if (!response.ok) return null;
    const data = await response.json();
    const results = Array.isArray(data.results) ? data.results : [];
    if (results.length === 0) return null;

    const targetArtist = cleanArtist.toLowerCase();
    const targetTitle = String(title || "").toLowerCase().trim();

    const best =
      results.find((r) => {
        const ra = String(r.artistName || "").toLowerCase();
        const rt = String(r.trackName || "").toLowerCase();
        return targetArtist && ra.includes(targetArtist) && rt.includes(targetTitle);
      }) ||
      results.find((r) => {
        const ra = String(r.artistName || "").toLowerCase();
        return targetArtist && (ra.includes(targetArtist) || targetArtist.includes(ra));
      }) ||
      results[0];

    const art = best.artworkUrl100
      ? best.artworkUrl100.replace(/\/\d+x\d+bb\./, "/300x300bb.")
      : "";

    return {
      url: "",
      coverUrl: art,
      duration: formatDuration(best.trackTimeMillis),
      source: "itunes"
    };
  } catch {
    return null;
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const type = getQueryParam(req, "type") || "track";

  if (type === "artists") {
    const rawNames = getQueryParam(req, "names");
    const names = rawNames
      ? rawNames.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20)
      : DEFAULT_ARTISTS;

    const entries = await Promise.all(
      names.map(async (name) => [name, await resolveArtistPortrait(name)])
    );

    const artists = {};
    let resolvedCount = 0;
    entries.forEach(([name, url]) => {
      if (url) {
        artists[name] = url;
        resolvedCount++;
      }
    });

    if (resolvedCount > 0 && typeof res.setHeader === "function") {
      res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
    }
    return res.status(200).json({ artists });
  }

  const title = getQueryParam(req, "title").trim();
  const artist = getQueryParam(req, "artist").trim();
  if (!title && !artist) {
    return res.status(400).json({ error: "Missing title or artist" });
  }

  const cacheKey = (title + "::" + artist).toLowerCase();
  const cached = trackCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    if (typeof res.setHeader === "function" && cached.data.source === "spotify") {
      res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
    }
    return res.status(200).json(cached.data);
  }

  let result = await searchTrackSpotify(title, artist);
  if (!result) {
    result = await searchTrackItunes(title, artist);
  }

  if (!result) {
    return res.status(200).json({ url: "", coverUrl: "", duration: "", source: "none" });
  }

  const ttlMs = result.source === "spotify" ? 24 * 60 * 60 * 1000 : 15 * 60 * 1000;
  trackCache.set(cacheKey, { data: result, expiresAt: Date.now() + ttlMs });

  if (typeof res.setHeader === "function") {
    res.setHeader(
      "Cache-Control",
      result.source === "spotify"
        ? "public, s-maxage=86400, stale-while-revalidate=604800"
        : "public, s-maxage=900, stale-while-revalidate=3600"
    );
  }

  return res.status(200).json(result);
};
