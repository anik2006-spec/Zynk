// =============================================
// MOOD MUSIC RECOMMENDER - app.js
// =============================================

// === Config resolution (local config.js -> inject-config.js -> empty for /api proxy) ===
var appConfig = (typeof CONFIG !== 'undefined' && CONFIG) ? CONFIG : {
  groqKey: window.__GROQ_KEY__ || "",
  spotifyClientId: window.__SPOTIFY_CLIENT_ID__ || "",
  spotifyClientSecret: window.__SPOTIFY_CLIENT_SECRET__ || ""
};

var moodButtons        = document.querySelectorAll('.mood-btn');
var moodInput          = document.getElementById('mood-input');
var submitBtn          = document.getElementById('submit-mood');
var loadingDiv         = document.getElementById('loading');
var resultsDiv         = document.getElementById('results');
var songCardsDiv       = document.getElementById('song-cards');
var artistMarqueeDiv   = document.getElementById('artist-marquee');
var appGalleryDiv      = document.getElementById('app-gallery');
var moodBackdropDiv    = document.getElementById('mood-backdrop');

// === Variables ===
var selectedMood = "";
var spotifyToken = "";
var spotifyTokenExpiresAt = 0;
var spotifyTokenPromise = null;
var activeBackdropIdx = 0;

var FEATURED_ARTISTS = [
  { name: "Taylor Swift",  initials: "TS", mood: "romantic",  prompt: "Taylor Swift dreamy midnight romantic pop",     imageUrl: "" },
  { name: "Justin Bieber", initials: "JB", mood: "happy",     prompt: "Justin Bieber upbeat feel-good pop",            imageUrl: "" },
  { name: "The Weeknd",    initials: "TW", mood: "energetic", prompt: "The Weeknd electric synthwave night drive",     imageUrl: "" },
  { name: "Billie Eilish", initials: "BE", mood: "sad",       prompt: "Billie Eilish moody late-night melancholic",    imageUrl: "" },
  { name: "SZA",           initials: "SZ", mood: "calm",      prompt: "SZA warm chill neo-soul",                       imageUrl: "" },
  { name: "Dua Lipa",      initials: "DL", mood: "energetic", prompt: "Dua Lipa high-energy disco pop",                imageUrl: "" },
  { name: "Ariana Grande", initials: "AG", mood: "romantic",  prompt: "Ariana Grande velvety R&B pop",                 imageUrl: "" },
  { name: "Lana Del Rey",  initials: "LD", mood: "sad",       prompt: "Lana Del Rey cinematic nostalgic indie",        imageUrl: "" },
  { name: "Coldplay",      initials: "CP", mood: "focused",   prompt: "Coldplay atmospheric uplifting focus",          imageUrl: "" },
  { name: "Drake",         initials: "DR", mood: "focused",   prompt: "Drake late-night ambient hip-hop",              imageUrl: "" }
];

// === Groq models to try (in order) ===
var GROQ_MODELS = [
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b"
];

// =============================================
// SPOTIFY - Get/refresh access token
// =============================================
async function parseJsonSafe(response) {
  var text = await response.text();
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error("Non-JSON response (HTTP " + response.status + ")");
  }
}

async function requestSpotifyTokenDirect() {
  var credentials = btoa(appConfig.spotifyClientId + ":" + appConfig.spotifyClientSecret);
  var response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Authorization": "Basic " + credentials,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: "grant_type=client_credentials"
  });

  var data = await parseJsonSafe(response);
  if (!response.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || ("Spotify token HTTP " + response.status));
  }
  return data;
}

async function requestSpotifyTokenFromApi() {
  var response = await fetch("/api/spotify-token");
  var data = await parseJsonSafe(response);
  if (!response.ok || !data.access_token) {
    throw new Error(data.error || ("Spotify API proxy HTTP " + response.status));
  }
  return data;
}

async function ensureSpotifyToken(forceRefresh) {
  if (!forceRefresh && spotifyToken && Date.now() < spotifyTokenExpiresAt) {
    return spotifyToken;
  }

  if (spotifyTokenPromise && !forceRefresh) {
    return spotifyTokenPromise;
  }

  spotifyTokenPromise = (async function() {
    try {
      var data;
      if (appConfig.spotifyClientId && appConfig.spotifyClientSecret) {
        try {
          data = await requestSpotifyTokenDirect();
        } catch (directErr) {
          console.warn("⚠️ Direct Spotify token failed, trying /api/spotify-token:", directErr.message);
          data = await requestSpotifyTokenFromApi();
        }
      } else {
        data = await requestSpotifyTokenFromApi();
      }

      spotifyToken = data.access_token;
      var expiresInSec = Number(data.expires_in) || 3600;
      spotifyTokenExpiresAt = Date.now() + Math.max(expiresInSec - 60, 60) * 1000;
      console.log("✅ Spotify token ready");
      return spotifyToken;
    } catch (err) {
      spotifyToken = "";
      spotifyTokenExpiresAt = 0;
      console.error("❌ Spotify token error:", err.message);
      return "";
    } finally {
      spotifyTokenPromise = null;
    }
  })();

  return spotifyTokenPromise;
}

// Warm up Spotify token and artist portraits on page load
ensureSpotifyToken(false);

// =============================================
// VELVET VINYL - Artist Marquee & Cross-Fade Backdrop
// =============================================
function setBackdropImage(url) {
  if (!moodBackdropDiv || !url || typeof moodBackdropDiv.querySelectorAll !== 'function') return;
  var layers = moodBackdropDiv.querySelectorAll('.mood-backdrop-layer');
  if (!layers || layers.length < 2) return;

  var currentLayer = layers[activeBackdropIdx];
  if (currentLayer.dataset && currentLayer.dataset.url === url) return;

  var nextIdx = activeBackdropIdx === 0 ? 1 : 0;
  var nextLayer = layers[nextIdx];
  nextLayer.style.backgroundImage = 'url("' + url + '")';
  if (nextLayer.dataset) nextLayer.dataset.url = url;
  nextLayer.classList.add('is-active');
  currentLayer.classList.remove('is-active');
  activeBackdropIdx = nextIdx;
}

function setMoodBackdropByKey(moodKey) {
  var match = FEATURED_ARTISTS.find(function(a) {
    return a.mood === moodKey && a.imageUrl;
  }) || FEATURED_ARTISTS.find(function(a) {
    return a.imageUrl;
  });
  if (match && match.imageUrl) {
    setBackdropImage(match.imageUrl);
  }
}

function renderArtistMarquee() {
  if (!artistMarqueeDiv) return;
  artistMarqueeDiv.innerHTML = "";

  var rows = [FEATURED_ARTISTS.slice(0, 5), FEATURED_ARTISTS.slice(5, 10)];
  rows.forEach(function(items, rowIdx) {
    var row = document.createElement('div');
    row.className = rowIdx === 1 ? 'marquee-row is-reverse' : 'marquee-row';

    var track = document.createElement('div');
    track.className = 'marquee-track';

    // Duplicate items so the CSS infinite loop is seamless
    var doubled = items.concat(items);
    doubled.forEach(function(artist) {
      var card = document.createElement('div');
      card.className = 'marquee-card';

      if (artist.imageUrl) {
        var img = document.createElement('img');
        img.src = artist.imageUrl;
        img.alt = artist.name;
        img.loading = 'lazy';
        card.appendChild(img);
      } else {
        var fb = document.createElement('div');
        fb.className = 'marquee-card-fallback';
        fb.textContent = artist.initials;
        card.appendChild(fb);
      }

      var label = document.createElement('span');
      label.textContent = artist.name;
      card.appendChild(label);
      track.appendChild(card);
    });

    row.appendChild(track);
    artistMarqueeDiv.appendChild(row);
  });
}

function renderAppGallery() {
  if (!appGalleryDiv) return;
  appGalleryDiv.innerHTML = "";

  // 5 upright vertical columns with rotated artist order so every column is taller than the viewport
  for (var colIdx = 0; colIdx < 5; colIdx++) {
    var col = document.createElement('div');
    col.className = 'gallery-col';

    var track = document.createElement('div');
    track.className = 'gallery-track';

    var offset = (colIdx * 2) % FEATURED_ARTISTS.length;
    var baseItems = FEATURED_ARTISTS.slice(offset).concat(FEATURED_ARTISTS.slice(0, offset)).slice(0, 6);
    var doubled = baseItems.concat(baseItems);

    doubled.forEach(function(artist) {
      var card = document.createElement('div');
      card.className = 'gallery-card';

      if (artist.imageUrl) {
        var img = document.createElement('img');
        img.src = artist.imageUrl;
        img.alt = artist.name;
        img.loading = 'lazy';
        card.appendChild(img);
      } else {
        var fb = document.createElement('div');
        fb.className = 'gallery-card-fallback';
        fb.textContent = artist.initials;
        card.appendChild(fb);
      }

      track.appendChild(card);
    });

    col.appendChild(track);
    appGalleryDiv.appendChild(col);
  }
}

async function fetchArtistPortrait(artistName, token) {
  var response = await fetch(
    "https://api.spotify.com/v1/search?q=" + encodeURIComponent(artistName) + "&type=artist&limit=1",
    { headers: { "Authorization": "Bearer " + token } }
  );
  if (!response.ok) return "";
  var data = await parseJsonSafe(response);
  var artist = data.artists && data.artists.items && data.artists.items[0];
  var images = artist && artist.images;
  return (images && images[0] && images[0].url) || "";
}

async function loadArtistShowcase() {
  var cacheKey = "zynk_artist_portraits_v1";
  try {
    if (typeof sessionStorage !== 'undefined') {
      var cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        var parsed = JSON.parse(cached);
        FEATURED_ARTISTS.forEach(function(a) {
          if (parsed[a.name]) a.imageUrl = parsed[a.name];
        });
      }
    }
  } catch (e) {}

  renderArtistMarquee();
  renderAppGallery();
  if (FEATURED_ARTISTS[0] && FEATURED_ARTISTS[0].imageUrl) {
    setBackdropImage(FEATURED_ARTISTS[0].imageUrl);
  }

  var missing = FEATURED_ARTISTS.filter(function(a) { return !a.imageUrl; });
  if (missing.length === 0) return;

  try {
    var token = await ensureSpotifyToken(false);
    if (!token) return;

    await Promise.all(missing.map(async function(artist) {
      try {
        var url = await fetchArtistPortrait(artist.name, token);
        if (url) artist.imageUrl = url;
      } catch (err) {}
    }));

    try {
      if (typeof sessionStorage !== 'undefined') {
        var map = {};
        FEATURED_ARTISTS.forEach(function(a) { if (a.imageUrl) map[a.name] = a.imageUrl; });
        sessionStorage.setItem(cacheKey, JSON.stringify(map));
      }
    } catch (e) {}

    renderArtistMarquee();
    renderAppGallery();
    if (!selectedMood && FEATURED_ARTISTS[0] && FEATURED_ARTISTS[0].imageUrl) {
      setBackdropImage(FEATURED_ARTISTS[0].imageUrl);
    }
  } catch (err) {}
}

if (artistMarqueeDiv || appGalleryDiv) {
  loadArtistShowcase();
}

// =============================================
// EVENT LISTENERS
// =============================================

// Mood buttons
moodButtons.forEach(function(btn) {
  btn.addEventListener('click', function() {
    moodButtons.forEach(function(b) {
      b.classList.remove('active');
    });
    btn.classList.add('active');
    selectedMood = btn.dataset.mood;
    if (document.body && document.body.dataset) {
      document.body.dataset.moodTheme = selectedMood;
    }
    setMoodBackdropByKey(selectedMood);
    getMusic(selectedMood);
  });
});

// Get Music button
submitBtn.addEventListener('click', function() {
  var customMood = moodInput.value.trim();
  if (customMood) {
    moodButtons.forEach(function(b) {
      b.classList.remove('active');
    });
    if (document.body && document.body.dataset) {
      delete document.body.dataset.moodTheme;
    }
    getMusic(customMood);
  } else {
    alert("Please type a mood or click a mood button!");
  }
});

// Enter key on input
moodInput.addEventListener('keydown', function(e) {
  if (e.key === 'Enter') {
    submitBtn.click();
  }
});

// =============================================
// GROQ - Call AI with a specific model
// =============================================
async function callGroq(model, prompt) {
  var response;

  if (appConfig.groqKey) {
    response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + appConfig.groqKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: model,
        messages: [
          {
            role: "system",
            content: "You are a music recommendation assistant. Always reply with only a valid JSON array. No markdown, no backticks, no extra explanation at all."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 2048
      })
    });
  } else {
    response = await fetch("/api/groq", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: model,
        prompt: prompt
      })
    });
  }

  var data = await parseJsonSafe(response);
  console.log("Groq [" + model + "] raw response:", data);

  if (!response.ok || data.error) {
    var err = new Error((data.error && data.error.message) || data.error || ("Groq HTTP " + response.status));
    err.status = response.status;
    throw err;
  }

  var content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!content) {
    throw new Error("Groq returned an empty response.");
  }
  return content;
}

async function fetchActiveGroqModels() {
  var response;
  if (appConfig.groqKey) {
    response = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { "Authorization": "Bearer " + appConfig.groqKey }
    });
  } else {
    response = await fetch("/api/groq");
  }

  var data = await parseJsonSafe(response);
  if (!response.ok || !Array.isArray(data.data)) {
    throw new Error((data.error && data.error.message) || data.error || ("Groq models HTTP " + response.status));
  }

  return data.data
    .filter(function(m) {
      if (!m || !m.id || m.active === false) return false;
      var id = m.id.toLowerCase();
      return !id.includes("whisper") && !id.includes("tts") && !id.includes("guard") && !id.includes("orpheus") && !id.includes("embed");
    })
    .map(function(m) { return m.id; });
}

function parseSongsJson(rawText) {
  var cleaned = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```json|```/gi, "")
    .trim();

  function tryParse(str) {
    var noTrailingCommas = str.replace(/,\s*([\]}])/g, "$1");
    var parsed = JSON.parse(noTrailingCommas);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.songs)) return parsed.songs;
    if (parsed && Array.isArray(parsed.tracks)) return parsed.tracks;
    return null;
  }

  try {
    var direct = tryParse(cleaned);
    if (direct) return direct;
  } catch (e) {}

  // Try extracting the JSON array bounds
  var start = cleaned.indexOf("[");
  if (start !== -1) {
    var end = cleaned.lastIndexOf("]");
    if (end > start) {
      try {
        var sliced = tryParse(cleaned.slice(start, end + 1));
        if (sliced) return sliced;
      } catch (e2) {}
    }

    // Recover complete objects if output was truncated mid-string
    var body = cleaned.slice(start);
    var lastBrace = body.lastIndexOf("}");
    while (lastBrace > 0) {
      var candidate = body.slice(0, lastBrace + 1) + "]";
      try {
        var recovered = tryParse(candidate);
        if (recovered && recovered.length > 0) return recovered;
      } catch (e3) {}
      lastBrace = body.lastIndexOf("}", lastBrace - 1);
    }
  }

  throw new Error("Could not parse valid song JSON from AI response.");
}

// =============================================
// MAIN - Get music recommendations
// =============================================
async function getMusic(mood) {
  // Show loading, hide old results
  loadingDiv.classList.remove('hidden');
  resultsDiv.classList.add('hidden');
  songCardsDiv.innerHTML = "";

  var prompt = 'The user is feeling: "' + mood + '". '
    + 'Recommend 6 songs that perfectly match this mood. '
    + 'Reply ONLY with a valid JSON array. No markdown, no backticks, no explanation, no line breaks inside string values. '
    + 'Each object in the array must have exactly these 4 keys: '
    + 'title, artist, genre, why.';

  try {
    var songs = null;
    var errors = [];
    var triedModels = {};

    async function tryModelList(models) {
      for (var i = 0; i < models.length; i++) {
        var model = models[i];
        if (triedModels[model]) continue;
        triedModels[model] = true;

        try {
          console.log("🔄 Trying model: " + model);
          var rawText = await callGroq(model, prompt);
          var parsedSongs = parseSongsJson(rawText);
          if (!Array.isArray(parsedSongs) || parsedSongs.length === 0) {
            throw new Error("AI response contained no songs.");
          }
          songs = parsedSongs;
          console.log("✅ Success with: " + model);
          return true;
        } catch (modelErr) {
          console.warn("⚠️ Model failed (" + model + "):", modelErr.message);
          errors.push(model + ": " + modelErr.message);
          if (modelErr.status === 401 || modelErr.status === 403) {
            throw new Error("Groq authentication failed (" + modelErr.message + "). Check your Groq API key in config.js.");
          }
        }
      }
      return false;
    }

    var succeeded = await tryModelList(GROQ_MODELS);

    // If preset models all failed, dynamically discover active models from Groq
    if (!succeeded) {
      try {
        console.log("🔄 Fetching active models from Groq...");
        var liveModels = await fetchActiveGroqModels();
        succeeded = await tryModelList(liveModels.slice(0, 6));
      } catch (listErr) {
        errors.push("models-list: " + listErr.message);
      }
    }

    // If all models failed
    if (!songs) {
      throw new Error("All models failed. " + errors.join(" | "));
    }

    // Show the song cards
    await displaySongs(songs, mood);

  } catch (err) {
    console.error("❌ Error:", err);
    var errP = document.createElement('p');
    errP.className = 'error-msg';
    errP.textContent = '❌ Error: ' + err.message;
    songCardsDiv.appendChild(errP);
    resultsDiv.classList.remove('hidden');

  } finally {
    // Always hide loading spinner
    loadingDiv.classList.add('hidden');
  }
}

// =============================================
// SPOTIFY - Search for a real track link
// =============================================
async function fetchSpotifyTrack(queryString, token) {
  var response = await fetch(
    "https://api.spotify.com/v1/search?q=" + encodeURIComponent(queryString) + "&type=track&limit=1",
    {
      headers: {
        "Authorization": "Bearer " + token
      }
    }
  );
  return response;
}

function formatDuration(ms) {
  if (!ms || isNaN(ms)) return "";
  var totalSec = Math.floor(ms / 1000);
  var mins = Math.floor(totalSec / 60);
  var secs = totalSec % 60;
  return mins + ":" + (secs < 10 ? "0" : "") + secs;
}

async function searchSpotify(title, artist) {
  try {
    var token = await ensureSpotifyToken(false);
    if (!token) {
      return null;
    }

    // Try exact field filter first, then broader search fallback
    var queries = [
      'track:"' + title + '" artist:"' + artist + '"',
      title + " " + artist
    ];

    for (var q = 0; q < queries.length; q++) {
      var response = await fetchSpotifyTrack(queries[q], token);

      if (response.status === 401) {
        token = await ensureSpotifyToken(true);
        if (!token) {
          return null;
        }
        response = await fetchSpotifyTrack(queries[q], token);
      }

      if (!response.ok) {
        console.warn("Spotify search HTTP error:", response.status);
        continue;
      }

      var data = await response.json();
      var track = data.tracks && data.tracks.items && data.tracks.items[0];
      if (track && track.external_urls && track.external_urls.spotify) {
        var images = track.album && track.album.images;
        var coverUrl = (images && images[1] && images[1].url) || (images && images[0] && images[0].url) || "";
        return {
          url: track.external_urls.spotify,
          coverUrl: coverUrl,
          duration: formatDuration(track.duration_ms)
        };
      }
    }

    return null;

  } catch (err) {
    console.warn("Spotify search failed for:", title, err);
    return null;
  }
}

// =============================================
// DISPLAY - Build and show song cards
// =============================================
async function displaySongs(songs, mood) {
  resultsDiv.classList.remove('hidden');
  resultsDiv.querySelector('h2').textContent = "Your playlist for: " + mood;

  var spotifyResults = await Promise.all(
    songs.map(function(song) {
      return searchSpotify(song.title || "", song.artist || "");
    })
  );

  // Cross-fade stage backdrop to the top matched cover art
  var firstCover = spotifyResults.find(function(r) { return r && r.coverUrl; });
  if (firstCover && firstCover.coverUrl) {
    setBackdropImage(firstCover.coverUrl);
  }

  for (var i = 0; i < songs.length; i++) {
    var song = songs[i] || {};
    var title = song.title || "Unknown Title";
    var artist = song.artist || "Unknown Artist";
    var genre = song.genre || "Music";
    var why = song.why || "";

    var match = spotifyResults[i];
    var directUrl = match && match.url;
    var spotifyUrl = directUrl || (
      "https://open.spotify.com/search/" + encodeURIComponent(title + " " + artist)
    );

    var card = document.createElement('div');
    card.className = 'song-card';
    card.style.animationDelay = (i * 80) + 'ms';

    // Top row: album cover with sliding vinyl peek + track title & artist
    var cardTop = document.createElement('div');
    cardTop.className = 'card-top';

    var coverShell = document.createElement('div');
    coverShell.className = 'cover-shell';

    var vinylPeek = document.createElement('div');
    vinylPeek.className = 'vinyl-peek';
    coverShell.appendChild(vinylPeek);

    var coverWrap = document.createElement('div');
    coverWrap.className = 'cover-wrap';

    if (match && match.coverUrl) {
      var img = document.createElement('img');
      img.className = 'cover-art';
      img.src = match.coverUrl;
      img.alt = title + ' cover';
      img.loading = 'lazy';
      coverWrap.appendChild(img);
    } else {
      var fallbackIcon = document.createElement('span');
      fallbackIcon.className = 'cover-fallback';
      fallbackIcon.textContent = '💿';
      coverWrap.appendChild(fallbackIcon);
    }

    var trackNum = document.createElement('span');
    trackNum.className = 'track-num';
    trackNum.textContent = (i < 9 ? '0' : '') + (i + 1);
    coverWrap.appendChild(trackNum);
    coverShell.appendChild(coverWrap);

    var trackMeta = document.createElement('div');
    trackMeta.className = 'track-meta';

    var h3 = document.createElement('h3');
    h3.textContent = title;
    trackMeta.appendChild(h3);

    var artistP = document.createElement('p');
    artistP.className = 'artist-line';
    artistP.textContent = artist;
    trackMeta.appendChild(artistP);

    cardTop.appendChild(coverShell);
    cardTop.appendChild(trackMeta);
    card.appendChild(cardTop);

    // Tags row: genre + optional track duration
    var tagRow = document.createElement('div');
    tagRow.className = 'tag-row';

    var genrePill = document.createElement('span');
    genrePill.className = 'genre-pill';
    genrePill.textContent = genre;
    tagRow.appendChild(genrePill);

    if (match && match.duration) {
      var durationPill = document.createElement('span');
      durationPill.className = 'duration-pill';
      durationPill.textContent = match.duration;
      tagRow.appendChild(durationPill);
    }

    card.appendChild(tagRow);

    // Why it fits
    var whyP = document.createElement('p');
    whyP.className = 'why-text';
    whyP.textContent = why;
    card.appendChild(whyP);

    // Spotify CTA
    var link = document.createElement('a');
    link.className = directUrl ? 'spotify-btn' : 'spotify-btn is-fallback';
    link.href = spotifyUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = directUrl ? '▶ Listen on Spotify' : '🔍 Search on Spotify';
    card.appendChild(link);

    songCardsDiv.appendChild(card);
  }

  if (typeof resultsDiv.scrollIntoView === 'function') {
    resultsDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

// Register service worker for installable PWA support on HTTPS/localhost
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && typeof window !== 'undefined' && window.isSecureContext) {
  window.addEventListener('load', function() {
    navigator.serviceWorker.register('/sw.js').catch(function() {});
  });
}