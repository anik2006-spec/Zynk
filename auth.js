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

// =============================================
// SIGN IN with Google popup
// =============================================
window.signInWithGoogle = async function() {
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    console.error("Sign-in error:", err.code, err.message);
    if (err.code === 'auth/popup-blocked') {
      alert("Popup was blocked! Please allow popups for this site.");
    } else if (err.code === 'auth/unauthorized-domain') {
      alert("This domain is not authorized in Firebase. Add it in Firebase Console → Authentication → Settings → Authorized Domains.");
    } else {
      alert("Sign-in failed: " + err.message);
    }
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
  var userName    = document.getElementById('user-name');
  var userPhoto   = document.getElementById('user-photo');

  if (user) {
    // User signed in — show app
    console.log("✅ Signed in as:", user.displayName);
    loginScreen.classList.add('hidden');
    appScreen.classList.remove('hidden');
    if (userName)  userName.textContent = user.displayName;
    if (userPhoto) userPhoto.src        = user.photoURL;
  } else {
    // User signed out — show login
    console.log("🔒 User signed out");
    loginScreen.classList.remove('hidden');
    appScreen.classList.add('hidden');
  }
});