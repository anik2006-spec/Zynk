// =============================================
// MOOD MUSIC RECOMMENDER - app.js
// =============================================

// === Get HTML elements ===
var moodButtons  = document.querySelectorAll('.mood-btn');
var moodInput    = document.getElementById('mood-input');
var submitBtn    = document.getElementById('submit-mood');
var loadingDiv   = document.getElementById('loading');
var resultsDiv   = document.getElementById('results');
var songCardsDiv = document.getElementById('song-cards');

// === Variables ===
var selectedMood = "";
var spotifyToken = "";

// === Groq models to try (in order) ===
var GROQ_MODELS = [
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
  "gemma2-9b-it"
];

// =============================================
// SPOTIFY - Get access token on page load
// =============================================
async function getSpotifyToken() {
  try {
    var credentials = btoa(CONFIG.spotifyClientId + ":" + CONFIG.spotifyClientSecret);

    var response = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        "Authorization": "Basic " + credentials,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: "grant_type=client_credentials"
    });

    var data = await response.json();
    spotifyToken = data.access_token;
    console.log("✅ Spotify token ready");

  } catch (err) {
    console.error("❌ Spotify token error:", err);
  }
}

// Run on page load
getSpotifyToken();

// =============================================
// EVENT LISTENERS
// =============================================

// Mood buttons
moodButtons.forEach(function(btn) {
  btn.addEventListener('click', function() {
    // Remove active from all, add to clicked
    moodButtons.forEach(function(b) {
      b.classList.remove('active');
    });
    btn.classList.add('active');
    selectedMood = btn.dataset.mood;
    getMusic(selectedMood);
  });
});

// Get Music button
submitBtn.addEventListener('click', function() {
  var customMood = moodInput.value.trim();
  if (customMood) {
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
  var response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + CONFIG.groqKey,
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
      max_tokens: 1024
    })
  });

  var data = await response.json();
  console.log("Groq [" + model + "] raw response:", data);

  // If Groq returns an error, throw it
  if (data.error) {
    throw new Error(data.error.message);
  }

  return data.choices[0].message.content;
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
    + 'Reply ONLY with a valid JSON array. No markdown, no backticks, no explanation. '
    + 'Each object in the array must have exactly these 4 keys: '
    + 'title, artist, genre, why.';

  try {
    var rawText = "";
    var lastError = "";

    // Try each model one by one until one works
    for (var i = 0; i < GROQ_MODELS.length; i++) {
      try {
        console.log("🔄 Trying model: " + GROQ_MODELS[i]);
        rawText = await callGroq(GROQ_MODELS[i], prompt);
        console.log("✅ Success with: " + GROQ_MODELS[i]);
        break; // stop loop if successful
      } catch (modelErr) {
        console.warn("⚠️ Model failed (" + GROQ_MODELS[i] + "):", modelErr.message);
        lastError = modelErr.message;
      }
    }

    // If all models failed
    if (!rawText) {
      throw new Error("All models failed. Last error: " + lastError);
    }

    // Clean up any accidental markdown backticks
    var cleaned = rawText.replace(/```json|```/g, "").trim();
    console.log("📄 Cleaned text:", cleaned);

    // Parse the JSON array
    var songs = JSON.parse(cleaned);

    // Show the song cards
    await displaySongs(songs, mood);

  } catch (err) {
    console.error("❌ Error:", err);
    songCardsDiv.innerHTML = '<p style="color:#f87171; font-size:1rem;">❌ Error: ' + err.message + '</p>';
    resultsDiv.classList.remove('hidden');

  } finally {
    // Always hide loading spinner
    loadingDiv.classList.add('hidden');
  }
}

// =============================================
// SPOTIFY - Search for a real track link
// =============================================
async function searchSpotify(title, artist) {
  try {
    var query = encodeURIComponent(title + " " + artist);

    var response = await fetch(
      "https://api.spotify.com/v1/search?q=" + query + "&type=track&limit=1",
      {
        headers: {
          "Authorization": "Bearer " + spotifyToken
        }
      }
    );

    var data = await response.json();
    var track = data.tracks && data.tracks.items && data.tracks.items[0];

    if (track) {
      return track.external_urls.spotify;
    } else {
      return null;
    }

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

  for (var i = 0; i < songs.length; i++) {
    var song = songs[i];

    // Try to get real Spotify link, fall back to search URL
    var spotifyUrl = await searchSpotify(song.title, song.artist);
    if (!spotifyUrl) {
      spotifyUrl = "https://open.spotify.com/search/"
        + encodeURIComponent(song.title + " " + song.artist);
    }

    // Create card element
    var card = document.createElement('div');
    card.className = 'song-card';
    card.innerHTML =
      '<h3>' + song.title + '</h3>' +
      '<p><strong>Artist:</strong> ' + song.artist + '</p>' +
      '<p><strong>Genre:</strong> ' + song.genre + '</p>' +
      '<p style="margin-top:0.5rem; font-style:italic; color:#a78bfa;">' + song.why + '</p>' +
      '<a href="' + spotifyUrl + '" target="_blank">▶ Listen on Spotify</a>';

    songCardsDiv.appendChild(card);
  }
}