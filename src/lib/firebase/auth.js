import { getAuth } from "firebase/auth";
import { getFirebaseApp } from "./app";

/**
 * Returns a Firebase Auth client instance connected directly to Firebase Auth.
 */
export function getFirebaseAuth() {
  const app = getFirebaseApp();
  return getAuth(app);
}
