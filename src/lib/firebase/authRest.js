import { getFirebaseConfig } from "./config";

const IDENTITY_TOOLKIT_BASE_URL = "https://identitytoolkit.googleapis.com/v1";

async function callIdentityToolkit(endpoint, payload) {
  const { apiKey } = getFirebaseConfig();
  const res = await fetch(
    `${IDENTITY_TOOLKIT_BASE_URL}/${endpoint}?key=${encodeURIComponent(apiKey)}`,
    {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
}

export async function signInWithFirebasePassword(email, password) {
  return callIdentityToolkit("accounts:signInWithPassword", {
    email,
    password,
    returnSecureToken: true,
  });
}

export async function sendFirebasePasswordReset(email) {
  return callIdentityToolkit("accounts:sendOobCode", {
    requestType: "PASSWORD_RESET",
    email,
  });
}

export async function sendFirebaseEmailVerification(idToken) {
  if (!idToken) {
    return { ok: false, status: 400, data: { error: { message: "MISSING_ID_TOKEN" } } };
  }
  return callIdentityToolkit("accounts:sendOobCode", {
    requestType: "VERIFY_EMAIL",
    idToken,
  });
}

export async function confirmFirebasePasswordReset(oobCode, newPassword) {
  return callIdentityToolkit("accounts:resetPassword", {
    oobCode,
    newPassword,
  });
}
