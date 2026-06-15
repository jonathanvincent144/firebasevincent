import { initializeApp, getApps, getApp, deleteApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";
import { FirebaseConfigType } from "./types";

export const DEFAULT_FIREBASE_CONFIG: FirebaseConfigType = {
  apiKey: "AIzaSyBL6CizzFGlV47XeMLPtfoa0cFNlmmeIrw",
  authDomain: "fir-gacor.firebaseapp.com",
  databaseURL: "https://fir-gacor-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "fir-gacor",
  storageBucket: "fir-gacor.firebasestorage.app",
  messagingSenderId: "46369364538",
  appId: "1:46369364538:web:b96440460c79d11b3cb303"
};

// Retrieve configuration
export function getFirebaseConfig(): FirebaseConfigType {
  const saved = localStorage.getItem("iot_relay_firebase_config");
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (e) {
      console.error("Gagal membaca konfigurasi Firebase kustom, menggunakan default.");
    }
  }
  return DEFAULT_FIREBASE_CONFIG;
}

// Check if configuration is custom
export function isCustomFirebaseConfig(): boolean {
  return localStorage.getItem("iot_relay_firebase_config") !== null;
}

// Save configuration
export function saveFirebaseConfig(config: FirebaseConfigType) {
  localStorage.setItem("iot_relay_firebase_config", JSON.stringify(config));
  // Delete the existing app to force re-initialization on page reload
  try {
    const existingApps = getApps();
    for (const app of existingApps) {
      deleteApp(app);
    }
  } catch (e) {
    console.error("Error cleaning up App for re-init", e);
  }
}

// Clear configuration
export function resetFirebaseConfig() {
  localStorage.removeItem("iot_relay_firebase_config");
}

let appInstance;
try {
  const config = getFirebaseConfig();
  if (getApps().length === 0) {
    appInstance = initializeApp(config);
  } else {
    appInstance = getApp();
  }
} catch (e) {
  console.error("Gagal inisialisasi Firebase", e);
  // Fallback to empty initialization if default key fails
  appInstance = initializeApp(DEFAULT_FIREBASE_CONFIG);
}

export const app = appInstance;
export const auth = getAuth(app);
export const rtdb = getDatabase(app);
