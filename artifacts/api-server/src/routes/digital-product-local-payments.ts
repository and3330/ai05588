import { digitalLocalConfig, digitalLocalHelpers } from "../lib/digitalProductLocalWiring";
import { verifyDigitalLocalNotification } from "../lib/digitalProductLocalPayments";
import { createDigitalLocalCallbackRouter } from "../lib/digitalProductLocalCallbacks";
import { digitalStore } from "../lib/digitalProductStore";
import { digitalGateways } from "../lib/digitalProductGateway";
import { getBaseUrl } from "../lib/base-url";

export default createDigitalLocalCallbackRouter({
  store: digitalStore, gateways: digitalGateways, baseUrl: getBaseUrl,
  verify: async (gateway, body) => verifyDigitalLocalNotification(gateway, body, await digitalLocalConfig(gateway), await digitalLocalHelpers()),
  // Never log signed forms, encrypted payloads, buyer details or keys.
  log: message => console.error(message),
});
