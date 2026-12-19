import "dotenv/config";

function required(key) {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required env variable: ${key}`);
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || "development",
  mongodbUri: required("MONGODB_URI"),
  // Must match the database BetterAuth writes users into on the client.
  dbName: process.env.DB_NAME || "careSync",
  // Comma-separated list of allowed browser origins.
  clientUrls: (process.env.CLIENT_URL || "http://localhost:3000")
    .split(",")
    .map((u) => u.trim().replace(/\/$/, ""))
    .filter(Boolean),
  serverUrl: (process.env.SERVER_URL || "http://localhost:5000").replace(/\/$/, ""),
  jwtSecret: required("JWT_SECRET"),
};

export const clientUrl = env.clientUrls[0];

export const stripeConfig = {
  secretKey: process.env.STRIPE_SECRET_KEY || "",
  webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
  currency: (process.env.STRIPE_CURRENCY || "bdt").toLowerCase(),
};
