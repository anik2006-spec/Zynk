// =============================================
// auth.js — Firebase Google Sign-In
// =============================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

// Paste YOUR firebaseConfig here
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_AUTH_DOMAIN",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// Initialize Firebase
const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

// Sign in with Google popup
window.signInWithGoogle = async function() {
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    console.error("Sign-in error:", err);
    alert("Sign-in failed. Please try again.");
  }
};

// Sign out
window.signOutUser = async function() {
  try {
    await signOut(auth);
  } catch (err) {
    console.error("Sign-out error:", err);
  }
};

// Watch auth state — show/hide app vs login screen
onAuthStateChanged(auth, function(user) {
  var loginScreen = document.getElementById('login-screen');
  var appScreen   = document.getElementById('app-screen');
  var userName    = document.getElementById('user-name');
  var userPhoto   = document.getElementById('user-photo');

  if (user) {
    // User is signed in
    loginScreen.classList.add('hidden');
    appScreen.classList.remove('hidden');
    userName.textContent  = user.displayName;
    userPhoto.src         = user.photoURL;
  } else {
    // User is signed out
    loginScreen.classList.remove('hidden');
    appScreen.classList.add('hidden');
  }
});