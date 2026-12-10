import { getDataConnect } from "firebase-admin/data-connect";
import { connectorConfig } from "@dataconnect/generated";
import { getFirebaseAdminApp } from "./admin";

/**
 * Executes a parameterized GraphQL query or mutation directly against PostgreSQL
 * via Firebase Data Connect Admin.
 */
export async function executeAdminGraphql(query, variables = {}) {
  const dc = getDataConnect(
    {
      serviceId: process.env.FIREBASE_DATACONNECT_SERVICE_ID || connectorConfig.service,
      location: process.env.FIREBASE_DATACONNECT_LOCATION || connectorConfig.location,
    },
    getFirebaseAdminApp()
  );

  const result = await dc.executeGraphql(query, { variables });
  if (Array.isArray(result.errors) && result.errors.length > 0) {
    throw new Error(result.errors[0].message || "Data Connect query failed.");
  }
  return result.data;
}
