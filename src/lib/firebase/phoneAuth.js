import {
  PhoneAuthProvider,
  RecaptchaVerifier,
  linkWithPhoneNumber,
  signInWithPhoneNumber,
  updatePhoneNumber,
} from "firebase/auth";
import { normalizePhoneToE164, DEFAULT_COUNTRY } from "../phone.js";

export const PHONE_OTP_RESEND_COOLDOWN_SECONDS = 60;

/**
 * Spark-plan safety guard: prevents real SMS requests in production
 * unless NEXT_PUBLIC_FIREBASE_PHONE_AUTH_ENABLED="true" is explicitly set.
 * Test phone numbers configured in Firebase Console still work in dev.
 */
export function isPhoneAuthSmsAllowed() {
  return String(process.env.NEXT_PUBLIC_FIREBASE_PHONE_AUTH_ENABLED || "").trim().toLowerCase() === "true";
}

/**
 * Normalize and validate phone input into E.164 format (defaults to India +91).
 */
export function normalizeAuthPhone(rawPhone, defaultCountryCode = DEFAULT_COUNTRY) {
  const e164 = normalizePhoneToE164(rawPhone, defaultCountryCode);
  if (!e164 || e164.length < 10 || e164.length > 16) {
    return null;
  }
  return e164;
}

/**
 * Create an invisible RecaptchaVerifier bound to a DOM container element ID.
 */
export function createPhoneRecaptchaVerifier(auth, containerId, { onExpired = null } = {}) {
  if (!auth) throw new Error("Firebase Auth instance is required.");
  if (!containerId) throw new Error("reCAPTCHA container ID is required.");

  return new RecaptchaVerifier(auth, containerId, {
    size: "invisible",
    ...(typeof onExpired === "function" ? { "expired-callback": onExpired } : {}),
  });
}

/**
 * Send a phone OTP to sign in (or register if new) via Firebase Phone Auth.
 */
export async function sendPhoneLoginOtp(auth, rawPhone, recaptchaVerifier, defaultCountryCode = DEFAULT_COUNTRY) {
  const phone = normalizeAuthPhone(rawPhone, defaultCountryCode);
  if (!phone) {
    const err = new Error("Enter a valid phone number with country code (e.g., +919876543210).");
    err.code = "auth/invalid-phone-number";
    throw err;
  }
  const confirmationResult = await signInWithPhoneNumber(auth, phone, recaptchaVerifier);
  return { confirmationResult, phone };
}

/**
 * Link a verified phone credential to the currently signed-in Firebase user
 * without creating a duplicate Firebase UID or UserProfile.
 */
export async function sendPhoneLinkOtp(auth, rawPhone, recaptchaVerifier, defaultCountryCode = DEFAULT_COUNTRY) {
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    const err = new Error("Sign in to your account before verifying a phone number.");
    err.code = "auth/requires-recent-login";
    throw err;
  }
  const phone = normalizeAuthPhone(rawPhone, defaultCountryCode);
  if (!phone) {
    const err = new Error("Enter a valid phone number with country code (e.g., +919876543210).");
    err.code = "auth/invalid-phone-number";
    throw err;
  }

  const hasExistingPhoneProvider =
    Array.isArray(currentUser.providerData) &&
    currentUser.providerData.some((p) => p?.providerId === "phone");

  if (hasExistingPhoneProvider) {
    // User already has a phone provider (e.g., assigned via Admin SDK at registration).
    // Verify OTP via PhoneAuthProvider and call updatePhoneNumber() to preserve UID.
    const provider = new PhoneAuthProvider(auth);
    const verificationId = await provider.verifyPhoneNumber(phone, recaptchaVerifier);
    const confirmationResult = {
      verificationId,
      async confirm(otp) {
        const credential = PhoneAuthProvider.credential(verificationId, otp);
        await updatePhoneNumber(currentUser, credential);
        return { user: currentUser };
      },
    };
    return { confirmationResult, phone };
  }

  const confirmationResult = await linkWithPhoneNumber(currentUser, phone, recaptchaVerifier);
  return { confirmationResult, phone };
}

/**
 * Confirm a 6-digit OTP code using Firebase's confirmationResult and return a fresh ID token.
 * OTP is never persisted or logged.
 */
export async function confirmPhoneOtp(confirmationResult, rawOtp) {
  const otp = String(rawOtp || "").replace(/\D/g, "").trim();
  if (otp.length !== 6) {
    const err = new Error("Enter the 6-digit verification code sent to your phone.");
    err.code = "auth/invalid-verification-code";
    throw err;
  }
  const credential = await confirmationResult.confirm(otp);
  const idToken = await credential.user.getIdToken(true);
  return {
    user: credential.user,
    idToken,
    phoneNumber: credential.user.phoneNumber || null,
  };
}

/**
 * Maps Firebase Phone Auth error codes into safe, user-facing messages.
 */
export function mapPhoneAuthError(err) {
  const code = String(err?.code || "");
  switch (code) {
    case "auth/invalid-phone-number":
      return "Please enter a valid mobile number with country code (e.g., +919876543210).";
    case "auth/credential-already-in-use":
      return "This phone number is already linked to another account.";
    case "auth/provider-already-linked":
      return "A phone number is already linked to this account.";
    case "auth/invalid-verification-code":
      return "The verification code you entered is invalid. Please check and try again.";
    case "auth/code-expired":
      return "The verification code has expired. Please request a new code.";
    case "auth/quota-exceeded":
      return "SMS verification quota has been temporarily exceeded. Please try again later.";
    case "auth/too-many-requests":
      return "Too many verification attempts. Please wait a while before trying again.";
    case "auth/captcha-check-failed":
      return "Security verification failed. Please refresh and try again.";
    case "auth/requires-recent-login":
      return "Please sign in again before linking or updating your phone number.";
    case "auth/operation-not-allowed":
      return "Phone Authentication is not enabled in Firebase Console yet.";
    default:
      return err?.message || "Phone verification failed. Please try again.";
  }
}
