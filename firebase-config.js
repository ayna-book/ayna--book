// Firebase Console -> Project settings -> General -> Your apps থেকে আসল মান বসান
const aynaFirebaseConfig = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

window.AYNA_FIREBASE_CONFIG = aynaFirebaseConfig;
window.firebaseConfig = aynaFirebaseConfig;

export const firebaseConfig = aynaFirebaseConfig;
export default aynaFirebaseConfig;