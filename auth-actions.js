
/* =====================================================
   AYNA BOOK — AUTH ACTIONS
   Version: 1.0
   File: auth-actions.js
===================================================== */

import { aynaAuth } from './app.js';

/* REGISTER */

export async function createAccount({
  displayName,
  email,
  password
}) {
  try {
    const result = await aynaAuth.register({
      displayName,
      email,
      password
    });

    console.log('AYNA Registration:', result);

    return {
      success: true,
      message: result.verificationSent
        ? 'অ্যাকাউন্ট তৈরি হয়েছে। Email যাচাই করুন।'
        : 'অ্যাকাউন্ট তৈরি হয়েছে। Verification email পাঠানো যায়নি।',
      data: result
    };

  } catch (error) {
    console.error('Registration Error:', error);

    return {
      success: false,
      message: error.message
    };
  }
}

/* LOGIN */

export async function loginAccount({
  email,
  password
}) {
  try {
    const result = await aynaAuth.login({
      email,
      password
    });

    console.log('AYNA Login:', result);

    return {
      success: true,
      message: 'Login successful!',
      data: result
    };

  } catch (error) {
    console.error('Login Error:', error);

    return {
      success: false,
      message: error.message
    };
  }
}

/* LOGOUT */

export async function logoutAccount() {
  try {
    await aynaAuth.logout();

    return {
      success: true,
      message: 'Logout successful.'
    };

  } catch (error) {
    console.error('Logout Error:', error);

    return {
      success: false,
      message: error.message
    };
  }
}

/* PASSWORD RESET */

export async function forgotPassword(email) {
  try {
    const result = await aynaAuth.resetPassword(email);

    return {
      success: true,
      message: 'Password reset email পাঠানো হয়েছে।',
      data: result
    };

  } catch (error) {
    console.error('Password Reset Error:', error);

    return {
      success: false,
      message: error.message
    };
  }
}

/* EMAIL VERIFICATION */

export async function verifyEmail() {
  try {
    const result = await aynaAuth.sendVerification();

    return {
      success: true,
      message: result.alreadyVerified
        ? 'আপনার Email ইতিমধ্যে Verified।'
        : 'Verification email পাঠানো হয়েছে।'
    };

  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
}

/* REFRESH USER */

export async function refreshAynaUser() {
  try {
    return {
      success: true,
      user: await aynaAuth.refreshUser()
    };

  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
}

/* END AUTH ACTIONS */
