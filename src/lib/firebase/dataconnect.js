import { getDataConnect } from "firebase/data-connect";
import { connectorConfig, dataConnectSettings } from "@dataconnect/generated";
import { getFirebaseApp } from "./app";

/**
 * Returns a Firebase Data Connect client configured with the generated
 * connectorConfig pointing directly to cloud Firebase Data Connect.
 */
export function getDataConnectClient() {
  const app = getFirebaseApp();
  return getDataConnect(app, connectorConfig, dataConnectSettings);
}
