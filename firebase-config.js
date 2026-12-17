// আপনার Firebase Console -> Project settings -> General -> Your apps থেকে কনফিগ বসিয়ে নিন
export const firebaseConfig = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

export function isFirebaseConfigured(config = firebaseConfig) {
  return Boolean(
    config &&
      config.apiKey &&
      !String(config.apiKey).startsWith("YOUR_") &&
      config.projectId &&
      !String(config.projectId).startsWith("YOUR_")
  );
}