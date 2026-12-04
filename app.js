// ==================================================
// AYNA BOOK ★
// COMPLETE FIREBASE APP
// Firebase SDK 13.4.0
// ==================================================

import { initializeApp } from
"https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    updateProfile,
    onAuthStateChanged,
    signOut
} from
"https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
    getDatabase,
    ref,
    set
} from
"https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

// ==================================================
// FIREBASE CONFIGURATION
// ==================================================

const firebaseConfig = {
    apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
    authDomain: "ayna-book.firebaseapp.com",
    databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "ayna-book",
    storageBucket: "ayna-book.firebasestorage.app",
    messagingSenderId: "805601138500",
    appId: "1:805601138500:web:47acdc90cb0cb521626911",
    measurementId: "G-RKHHSKNB4B"
};

// ==================================================
// INITIALIZE FIREBASE
// ==================================================

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const database = getDatabase(app);

// ==================================================
// ELEMENTS
// ==================================================

const message = document.getElementById("message");

const registrationForm =
    document.getElementById("registrationForm");

const loginForm =
    document.getElementById("loginForm");

const registerSection =
    document.getElementById("registerSection");

const loginSection =
    document.getElementById("loginSection");

// ==================================================
// MESSAGE FUNCTION
// ==================================================

function showMessage(text, success = false) {
    if (!message) return;

    message.textContent = text;
    message.style.color = success ? "green" : "red";
}

// ==================================================
// REGISTRATION SYSTEM
// ==================================================

registrationForm?.addEventListener("submit", async (e) => {

    e.preventDefault();

    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const phone = document.getElementById("phone").value.trim();

    const password =
        document.getElementById("password").value;

    const confirmPassword =
        document.getElementById("confirmPassword").value;

    if (!name || !email || !phone || !password) {
        showMessage("সব তথ্য পূরণ করুন");
        return;
    }

    if (password.length < 6) {
        showMessage("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে");
        return;
    }

    if (password !== confirmPassword) {
        showMessage("পাসওয়ার্ড দুটি মিলছে না");
        return;
    }

    const button = registrationForm.querySelector("button");

    button.disabled = true;
    button.textContent = "Registering...";

    try {

        // CREATE ACCOUNT

        const result = await createUserWithEmailAndPassword(
            auth,
            email,
            password
        );

        const user = result.user;

        // UPDATE PROFILE

        await updateProfile(user, {
            displayName: name
        });

        // SAVE USER DATA

        await set(ref(database, "users/" + user.uid), {
            uid: user.uid,
            name: name,
            email: email,
            phone: phone,
            createdAt: Date.now()
        });

        showMessage(
            "অভিনন্দন! Registration সফল হয়েছে।",
            true
        );

        registrationForm.reset();

    } catch (error) {

        console.error("Registration Error:", error);

        const errors = {
            "auth/email-already-in-use": "এই Email দিয়ে আগে অ্যাকাউন্ট তৈরি হয়েছে",
            "auth/invalid-email": "Email ঠিকানা সঠিক নয়",
            "auth/weak-password": "পাসওয়ার্ড আরও শক্তিশালী করুন",
            "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন",
            "auth/operation-not-allowed": "Firebase Email/Password চালু করুন",
            "PERMISSION_DENIED": "Database Rules পরীক্ষা করুন"
        };

        showMessage(
            errors[error.code] || error.message
        );

    } finally {

        button.disabled = false;
        button.textContent = "Register Now";

    }

});

// ==================================================
// LOGIN SYSTEM
// ==================================================

loginForm?.addEventListener("submit", async (e) => {

    e.preventDefault();

    const email =
        document.getElementById("loginEmail").value.trim();

    const password =
        document.getElementById("loginPassword").value;

    const button = loginForm.querySelector("button");

    button.disabled = true;
    button.textContent = "Logging in...";

    try {

        await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

        showMessage("Login সফল হয়েছে!", true);

        loginForm.reset();

    } catch (error) {

        console.error("Login Error:", error);

        showMessage(
            error.code === "auth/invalid-credential"
                ? "Email অথবা Password ভুল"
                : error.message
        );

    } finally {

        button.disabled = false;
        button.textContent = "Login";

    }

});

// ==================================================
// SWITCH LOGIN AND REGISTER
// ==================================================

document.getElementById("showLogin")
?.addEventListener("click", () => {

    registerSection.classList.add("hidden");
    loginSection.classList.remove("hidden");

    showMessage("");

});

document.getElementById("showRegister")
?.addEventListener("click", () => {

    loginSection.classList.add("hidden");
    registerSection.classList.remove("hidden");

    showMessage("");

});

// ==================================================
// AUTHENTICATION STATUS
// ==================================================

onAuthStateChanged(auth, (user) => {

    if (user) {

        console.log("AYNA BOOK User Logged In:", user.email);

    } else {

        console.log("AYNA BOOK User Logged Out");

    }

});

// ==================================================
// LOGOUT FUNCTION
// ==================================================

window.logoutUser = async function () {

    try {

        await signOut(auth);

        showMessage("Logout সফল হয়েছে", true);

    } catch (error) {

        console.error(error);
        showMessage(error.message);

    }

};

// ==================================================
// FIREBASE READY
// ==================================================

console.log("AYNA BOOK Firebase Initialized");
console.log("Authentication Ready");
console.log("Realtime Database Ready");