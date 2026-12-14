// =============================================
// auth.js — Firebase Google Sign-In
// =============================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

// Your Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyAdbyAYIXX5V-MBxjYaOihK8UeVrMM6O1Q",
  authDomain: "mood-music-app-1c995.firebaseapp.com",
  projectId: "mood-music-app-1c995",
  storageBucket: "mood-music-app-1c995.firebasestorage.app",
  messagingSenderId: "972174300632",
  appId: "1:972174300632:web:61acfc608a66c785d10ead"
};

// Initialize Firebase
const app     = initializeApp(firebaseConfig);
const auth    = getAuth(app);
const provider = new GoogleAuthProvider();

function showAuthError(msg) {
  var el = document.getElementById('auth-error');
  if (!el) return;
  if (msg) {
    el.textContent = msg;
    el.classList.remove('hidden');
  } else {
    el.textContent = '';
    el.classList.add('hidden');
  }
}

// =============================================
// SIGN IN with Google popup
// =============================================
window.signInWithGoogle = async function() {
  var btn = document.getElementById('google-signin-btn');
  showAuthError("");

  if (!window.isSecureContext && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
    showAuthError("Google Sign-In requires HTTPS (or localhost). Mobile browsers block sign-in on plain http:// IP addresses — open via your Vercel HTTPS link or Chrome USB port forwarding.");
    return;
  }

  try {
    if (btn) btn.disabled = true;
    await signInWithPopup(auth, provider);
  } catch (err) {
    console.error("Sign-in error:", err.code, err.message);
    if (err.code === 'auth/popup-blocked') {
      showAuthError("Popup was blocked! Please allow popups for this site and try again.");
    } else if (err.code === 'auth/unauthorized-domain') {
      showAuthError("This domain (" + location.hostname + ") is not authorized in Firebase Console → Authentication → Settings → Authorized domains.");
    } else if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') {
      showAuthError("Sign-in window closed before completing login. Please try again.");
    } else {
      showAuthError("Sign-in failed: " + err.message);
    }
  } finally {
    if (btn) btn.disabled = false;
  }
};

// =============================================
// SIGN OUT
// =============================================
window.signOutUser = async function() {
  try {
    await signOut(auth);
    console.log("✅ Signed out successfully");
  } catch (err) {
    console.error("Sign-out error:", err);
  }
};

// =============================================
// WATCH AUTH STATE — show/hide screens
// =============================================
onAuthStateChanged(auth, function(user) {
  var loginScreen = document.getElementById('login-screen');
  var appScreen   = document.getElementById('app-screen');
  var appGallery  = document.getElementById('app-gallery');
  var userName    = document.getElementById('user-name');
  var userPhoto   = document.getElementById('user-photo');

  if (user) {
    // User signed in — show app
    console.log("✅ Signed in as:", user.displayName);
    loginScreen.classList.add('hidden');
    appScreen.classList.remove('hidden');
    if (appGallery) appGallery.classList.remove('hidden');
    if (userName)   userName.textContent = user.displayName || user.email || "Listener";
    if (userPhoto && user.photoURL) {
      userPhoto.src = user.photoURL;
      userPhoto.classList.remove('hidden');
    } else if (userPhoto) {
      userPhoto.classList.add('hidden');
    }
  } else {
    // User signed out — show login
    console.log("🔒 User signed out");
    loginScreen.classList.remove('hidden');
    appScreen.classList.add('hidden');
    if (appGallery) appGallery.classList.add('hidden');
  }
});