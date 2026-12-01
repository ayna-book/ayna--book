
import {
  auth
} from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// HTML Elements
const message = document.getElementById("message");

// Display Message
function showMessage(text, type = "success") {
  if (!message) return;

  message.textContent = text;
  message.className = "message " + type;
}

// Check Firebase Login Session
onAuthStateChanged(auth, (user) => {

  if (user) {

    console.log("AYNA BOOK User Logged In");

    console.log("User UID:", user.uid);
    console.log("User Email:", user.email);
    console.log("User Name:", user.displayName);

    showMessage(
      "স্বাগতম " + (user.displayName || user.email),
      "success"
    );

  } else {

    console.log("No User Logged In");

  }

});

// Logout Function
async function logoutUser() {

  try {

    await signOut(auth);

    showMessage(
      "আপনি সফলভাবে Logout করেছেন।",
      "success"
    );

  } catch (error) {

    console.error("Logout Error:", error);

    showMessage(
      "Logout Error: " + error.message,
      "error"
    );

  }

}

// Make Logout Available
window.logoutUser = logoutUser;

// Firebase Error Handler
window.addEventListener("unhandledrejection", (event) => {

  console.error("Firebase Error:", event.reason);

});

// AYNA BOOK Initialized
console.log("AYNA BOOK Initialized Successfully");
