import Stripe from "stripe";
import { stripeConfig } from "../../config/env.js";
import { ApiError } from "../../utils/apiError.js";

let client = null;

export function stripeEnabled() {
  return Boolean(stripeConfig.secretKey);
}

export function getStripe() {
  if (!stripeEnabled()) {
    throw new ApiError(503, "Online payment is not configured. Add STRIPE_SECRET_KEY to the server .env.");
  }
  client ??= new Stripe(stripeConfig.secretKey);
  return client;
}
