import { createDiditWebhookHandler } from "./handler.mjs";

// External webhook: deploy only on TEST with --no-verify-jwt.
// The handler verifies the provider's full-body HMAC before any database call.
Deno.serve(createDiditWebhookHandler({
  getEnv: (name: string) => Deno.env.get(name),
  request: globalThis.fetch.bind(globalThis),
}));
