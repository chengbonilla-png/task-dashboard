import Anthropic from "@anthropic-ai/sdk";
import { createHandler } from "../../lib/chat.mjs";

// Netlify AI Gateway entrega la clave y la dirección: no hay secretos en el código.
export default createHandler({
  createClient: () => new Anthropic({ maxRetries: 1 }),
  getModel: () => Netlify.env.get("WEALTH_BOT_MODEL") || "claude-opus-5-6",
});

export const config = {
  path: "/api/chat",
  method: "POST",
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 8 },
};
