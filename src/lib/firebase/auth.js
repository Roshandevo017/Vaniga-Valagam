import { getAuth } from "firebase/auth";
import { getCustomerFirebaseApp, getFirebaseApp } from "./app";

/**
 * Returns a Firebase Auth client instance for business/admin sessions.
 */
export function getFirebaseAuth() {
  const app = getFirebaseApp();
  return getAuth(app);
}

/**
 * Returns an isolated Firebase Auth client instance for customer storefront sessions.
 */
export function getCustomerFirebaseAuth() {
  const app = getCustomerFirebaseApp();
  return getAuth(app);
}
