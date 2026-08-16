<div align="center">

# 🎵 Mood Music Recommender

### *Tell us how you feel — we'll find your soundtrack.*

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Groq](https://img.shields.io/badge/Groq_AI-FF6B35?style=for-the-badge&logo=ai&logoColor=white)
![Spotify](https://img.shields.io/badge/Spotify-1DB954?style=for-the-badge&logo=spotify&logoColor=white)

<br/>

> A sleek, AI-powered web app that recommends 6 perfect songs based on your current mood —
> powered by **Groq AI (LLaMA 3.3)** and linked directly to **Spotify**.

<br/>

![Demo Preview](https://img.shields.io/badge/Status-Live-brightgreen?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)
![Made with Love](https://img.shields.io/badge/Made%20with-%E2%9D%A4-red?style=flat-square)

</div>

---

## ✨ Features

- 🎭 **6 mood presets** — Happy, Sad, Energetic, Calm, Romantic, Focused
- ✍️ **Custom mood input** — type anything like *"nostalgic"* or *"3am overthinking"*
- 🤖 **Groq AI powered** — uses LLaMA 3.3 70B to generate contextual song recommendations
- 🎵 **Spotify integration** — every song card links directly to Spotify
- 🔄 **Auto model fallback** — tries 3 AI models automatically if one fails
- 🌙 **Dark themed UI** — modern purple-accented design
- ⚡ **Zero backend** — runs entirely in the browser, no server needed

---

## 🖥️ Live Demo

> 🚀 **[Try it live →](https://YOUR-USERNAME.github.io/mood-music-app)**

---

## 📸 Screenshots

| Mood Selection | Song Cards |
|---|---|
| Pick a mood or type your own | Get 6 AI-curated songs instantly |

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| **HTML5 + CSS3** | Structure and dark-themed UI |
| **Vanilla JavaScript** | App logic, API calls, DOM manipulation |
| **Groq API** | LLaMA 3.3 70B for song recommendations |
| **Spotify Web API** | Fetching real track links |
| **Live Server** | Local development server |

---

## 📁 Project Structure

```
mood-music-app/
│
├── index.html        # Main HTML structure
├── style.css         # Dark theme styling
├── app.js            # Core logic (Groq + Spotify integration)
├── config.js         # API keys (NOT committed to GitHub)
├── .gitignore        # Excludes config.js from version control
└── README.md         # You are here!
```

---

## 🚀 Getting Started

### Prerequisites

- A modern browser (Chrome / Edge / Firefox)
- [VS Code](https://code.visualstudio.com/) with the **Live Server** extension
- A free [Groq API key](https://console.groq.com/keys)
- A free [Spotify Developer](https://developer.spotify.com/dashboard) account

---

### Installation

**1. Clone the repository**
```bash
git clone https://github.com/YOUR-USERNAME/mood-music-app.git
cd mood-music-app
```

**2. Create your `config.js` file**

Create a file called `config.js` in the project root:
```js
const CONFIG = {
  groqKey: "gsk_YOUR_GROQ_KEY_HERE",
  spotifyClientId: "YOUR_SPOTIFY_CLIENT_ID",
  spotifyClientSecret: "YOUR_SPOTIFY_CLIENT_SECRET"
};
```

**3. Get your API keys**

| API | Where to get it | Free? |
|---|---|---|
| Groq | [console.groq.com/keys](https://console.groq.com/keys) | ✅ Yes |
| Spotify | [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) | ✅ Yes |

**4. Run the app**

Right-click `index.html` in VS Code → **"Open with Live Server"**

Your app opens at `http://127.0.0.1:5500` 🎉

---

## 🤖 How It Works

```
User selects/types a mood
        ↓
Groq AI (LLaMA 3.3 70B) generates 6 song recommendations in JSON
        ↓
App fetches real Spotify links for each song
        ↓
Song cards rendered with title, artist, genre, reason + Spotify link
```

The AI is prompted to return a **strict JSON array** — no markdown, no fluff. Each song object contains:

```json
[
  {
    "title": "Here Comes the Sun",
    "artist": "The Beatles",
    "genre": "Classic Rock",
    "why": "Its uplifting melody perfectly matches a happy mood."
  }
]
```

---

## 🔒 Security

- `config.js` is listed in `.gitignore` — your API keys are **never** pushed to GitHub
- Never share your `config.js` file publicly
- If you accidentally expose your keys, regenerate them immediately at the respective dashboards

---

## 🗺️ Roadmap

- [ ] Add audio preview playback (iTunes API)
- [ ] Save favourite playlists to localStorage
- [ ] Add dark/light theme toggle
- [ ] Build as a React Native mobile app
- [ ] Add YouTube Music as an alternative to Spotify

---

## 🤝 Contributing

Contributions are welcome! Feel free to:

1. Fork the repo
2. Create a new branch (`git checkout -b feature/your-feature`)
3. Commit your changes (`git commit -m "Add your feature"`)
4. Push to the branch (`git push origin feature/your-feature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the **MIT License** — feel free to use, modify, and distribute.

---

## 👨‍💻 Author

**Anik** — B.Tech CSE (Data Science) @ SRM Institute of Technology

[![GitHub](https://img.shields.io/badge/GitHub-anik2006-181717?style=flat-square&logo=github)](https://github.com/anik2006)

---

<div align="center">

**If you found this project helpful, please consider giving it a ⭐ on GitHub!**

*Built with 💜 and too many API errors.*

</div>
