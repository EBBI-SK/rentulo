import { createDiditSessionHandler } from "./handler.mjs";

// Step 2: TEST/Sandbox only. The handler independently rejects every other project.
Deno.serve(createDiditSessionHandler({
  getEnv: (name: string) => Deno.env.get(name),
  request: globalThis.fetch.bind(globalThis),
}));
