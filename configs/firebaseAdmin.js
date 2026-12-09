import admin from "firebase-admin";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

let serviceAccount;

// Render: Read credentials from environment variable
if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
  const decodedCredentials = Buffer.from(
    process.env.FIREBASE_SERVICE_ACCOUNT_BASE64,
    "base64",
  ).toString("utf8");

  serviceAccount = JSON.parse(decodedCredentials);
} else {
  // Local development: Read credentials from JSON file
  const serviceAccountPath = fileURLToPath(
    new URL("../firebase-service-account.json", import.meta.url),
  );

  if (!existsSync(serviceAccountPath)) {
    throw new Error("Firebase service account credentials not found.");
  }

  serviceAccount = JSON.parse(readFileSync(serviceAccountPath, "utf8"));
}

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

export default admin;
