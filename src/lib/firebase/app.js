import { getApp, getApps, initializeApp } from "firebase/app";
import { getFirebaseConfig } from "./config";

/**
 * Returns a singleton Firebase App instance safe for Next.js HMR and SSR/CSR.
 */
export function getFirebaseApp() {
  const existing = getApps().find((a) => a.name === "[DEFAULT]");
  if (existing) {
    return existing;
  }
  return initializeApp(getFirebaseConfig());
}

/**
 * Isolated Firebase App instance for customer storefront authentication so
 * customer sign-in/sign-out never affects business/admin Firebase Auth state.
 */
export function getCustomerFirebaseApp() {
  const existing = getApps().find((a) => a.name === "vv-customer");
  if (existing) {
    return existing;
  }
  return initializeApp(getFirebaseConfig(), "vv-customer");
}
