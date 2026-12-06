import AbacatePay from "abacatepay-nodejs-sdk";

// Initialize Abacate Pay client (singleton)
type AbacatePayClient = ReturnType<typeof AbacatePay>;
let abacateClient: AbacatePayClient | null = null;

export function getAbacateClient(): AbacatePayClient {
  if (!abacateClient) {
    const apiKey = process.env.ABACATEPAY_API_KEY;
    if (!apiKey) {
      throw new Error("ABACATEPAY_API_KEY environment variable is not set");
    }
    abacateClient = AbacatePay(apiKey);
  }
  return abacateClient;
}
