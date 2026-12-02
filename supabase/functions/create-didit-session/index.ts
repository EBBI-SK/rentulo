import { createDiditSessionHandler } from "./handler.mjs";

// PROD/LIVE only. The handler independently rejects every other project.
Deno.serve(createDiditSessionHandler({
  getEnv: (name: string) => Deno.env.get(name),
  request: globalThis.fetch.bind(globalThis),
}));
