import { getApp, getApps, initializeApp } from "firebase/app";
import { getFirebaseConfig } from "./config";

/**
 * Returns a singleton Firebase App instance safe for Next.js HMR and SSR/CSR.
 */
export function getFirebaseApp() {
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp(getFirebaseConfig());
}
