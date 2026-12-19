import { createDigitalLocalGateway, type LocalConfig, type LocalCrypto, type LocalGateway } from "./digitalProductLocalPayments";

const present = (gateway: LocalGateway) => {
  const prefix = gateway === "ecpay" ? "ECPAY" : "NEWEBPAY";
  return Boolean(process.env[`${prefix}_MERCHANT_ID`] && process.env[`${prefix}_HASH_KEY`] && process.env[`${prefix}_HASH_IV`]);
};

export async function digitalLocalConfig(gateway: LocalGateway): Promise<LocalConfig> {
  if (gateway === "ecpay") return (await import("../routes/ecpay")).getEcpayPaymentConfig();
  return (await import("../routes/newebpay")).getNewebpayConfig();
}

export async function digitalLocalHelpers(): Promise<LocalCrypto> {
  const [ecpay, newebpay] = await Promise.all([import("../routes/ecpay"), import("../routes/newebpay")]);
  return { ecpayMac: ecpay.buildCheckMacValue, taiwanDate: ecpay.formatTaiwanDateTime, encrypt: newebpay.aesEncrypt, tradeSha: newebpay.buildTradeSha };
}

export function wiredDigitalLocalGateway(gateway: LocalGateway) {
  const adapter = createDigitalLocalGateway(gateway, () => digitalLocalConfig(gateway), digitalLocalHelpers);
  return { ...adapter, isConfigured: () => present(gateway) };
}
