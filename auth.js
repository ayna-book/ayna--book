
import {
  auth,
  db,
  database,
  storage,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  doc,
  setDoc,
  getDoc,
  ref,
  set,
  storageRef,
  uploadBytes,
  getDownloadURL
} from "./firebase.js";

// HTML elements
const registerForm = document.getElementById("registerForm");
const loginForm = document.getElementById("loginForm");

const messageBox = document.getElementById("message");

function showMessage(message, type = "error") {
  if (messageBox) {
    messageBox.textContent = message;
    messageBox.style.color =
      type === "success" ? "#16a34a" : "#dc2626";
  } else {
    alert(message);
  }
}

function getValue(id) {
  return document.getElementById(id)?.value?.trim() || "";
}

// Register user
if (registerForm) {
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = getValue("name");
    const email = getValue("email").toLowerCase();
    const phone = getValue("phone");
    const password = getValue("password");
    const confirmPassword = getValue("confirmPassword");

    const photoInput = document.getElementById("profilePhoto");
    const photoFile = photoInput?.files?.[0] || null;

    if (!name || !email || !password) {
      showMessage("সব প্রয়োজনীয় তথ্য পূরণ করুন।");
      return;
    }

    if (password.length < 6) {
      showMessage("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
      return;
    }

    if (confirmPassword && password !== confirmPassword) {
      showMessage("দুটি পাসওয়ার্ড মিলছে না।");
      return;
    }

    const submitButton = registerForm.querySelector(
      'button[type="submit"]'
    );

    if (submitButton) submitButton.disabled = true;

    try {
      const userCredential =
        await createUserWithEmailAndPassword(
          auth,
          email,
          password
        );

      const user = userCredential.user;
      let photoURL = "";

      // Upload profile photo if selected
      if (photoFile) {
        if (!photoFile.type.startsWith("image/")) {
          throw new Error("শুধু ছবি আপলোড করা যাবে।");
        }

        if (photoFile.size > 5 * 1024 * 1024) {
          throw new Error("ছবির সাইজ ৫ MB-এর কম হতে হবে।");
        }

        const imageRef = storageRef(
          storage,
          `profilePhotos/${user.uid}/${Date.now()}_${photoFile.name}`
        );

        await uploadBytes(imageRef, photoFile);
        photoURL = await getDownloadURL(imageRef);
      }

      const profile = {
        uid: user.uid,
        name,
        email,
        phone,
        photoURL,
        emailVerified: false,
        accountType: "personal",
        plan: "free",
        status: "active",
        profileLocked: false,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      // Save profile to Firestore
      await setDoc(doc(db, "users", user.uid), profile);

      // Save profile to Realtime Database
      await set(
        ref(database, `users/${user.uid}/profile`),
        profile
      );

      // Send verification email
      await sendEmailVerification(user);

      showMessage(
        "রেজিস্ট্রেশন সফল হয়েছে। ইমেইল যাচাই করুন।",
        "success"
      );

      window.location.href = "verify-email.html";

    } catch (error) {
      console.error("Registration error:", error);

      const messages = {
        "auth/email-already-in-use":
          "এই ইমেইল দিয়ে আগে অ্যাকাউন্ট খোলা হয়েছে।",
        "auth/invalid-email":
          "সঠিক ইমেইল ঠিকানা লিখুন।",
        "auth/weak-password":
          "পাসওয়ার্ড আরও শক্তিশালী করুন।",
        "auth/network-request-failed":
          "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
        "auth/operation-not-allowed":
          "Firebase Console-এ Email/Password Authentication চালু করুন।"
      };

      showMessage(
        messages[error.code] ||
        error.message ||
        "রেজিস্ট্রেশন করা যায়নি।"
      );

    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
}

// Login user
if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = getValue("email").toLowerCase();
    const password = getValue("password");

    if (!email || !password) {
      showMessage("ইমেইল ও পাসওয়ার্ড লিখুন।");
      return;
    }

    const submitButton = loginForm.querySelector(
      'button[type="submit"]'
    );

    if (submitButton) submitButton.disabled = true;

    try {
      const userCredential =
        await signInWithEmailAndPassword(
          auth,
          email,
          password
        );

      const user = userCredential.user;

      // Reload user to get latest verification status
      await user.reload();

      if (!user.emailVerified) {
        window.location.href = "verify-email.html";
        return;
      }

      window.location.href = "dashboard.html";

    } catch (error) {
      console.error("Login error:", error);

      const messages = {
        "auth/invalid-credential":
          "ইমেইল অথবা পাসওয়ার্ড ভুল।",
        "auth/user-not-found":
          "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",
        "auth/wrong-password":
          "পাসওয়ার্ড সঠিক নয়।",
        "auth/invalid-email":
          "সঠিক ইমেইল লিখুন।",
        "auth/too-many-requests":
          "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।",
        "auth/network-request-failed":
          "ইন্টারনেট সংযোগ পরীক্ষা করুন।"
      };

      showMessage(
        messages[error.code] ||
        error.message ||
        "লগইন করা যায়নি।"
      );

    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
}

// Password reset
const resetButton = document.getElementById("forgotPassword");

if (resetButton) {
  resetButton.addEventListener("click", async () => {
    const email = getValue("email").toLowerCase();

    if (!email) {
      showMessage("আগে আপনার ইমেইল লিখুন।");
      return;
    }

    try {
      await sendPasswordResetEmail(auth, email);

      showMessage(
        "পাসওয়ার্ড রিসেট লিংক ইমেইলে পাঠানো হয়েছে।",
        "success"
      );

    } catch (error) {
      console.error("Password reset error:", error);
      showMessage(error.message);
    }
  });
}

// Logout
const logoutButton = document.getElementById("logoutBtn");

if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    try {
      await signOut(auth);
      window.location.href = "index.html";
    } catch (error) {
      console.error("Logout error:", error);
      showMessage("লগআউট করা যায়নি।");
    }
  });
}
