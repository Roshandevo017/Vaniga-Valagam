export function getFirebaseConfig() {
  return {
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "vaiga-valagam",
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "",
    authDomain:
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
      "vaiga-valagam.firebaseapp.com",
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "",
  };
}
