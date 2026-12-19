/**
 * Cloudflare Worker entrypoint:
 * - Routes /api/comments and /api/subscribe to our serverless handlers
 * - Serves all static blog files via Cloudflare Static Assets (env.ASSETS)
 */
import * as comments from "./functions/api/comments.js";
import * as subscribe from "./functions/api/subscribe.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api/comments") {
      if (request.method === "GET") return comments.onRequestGet({ request, env, ctx });
      if (request.method === "POST") return comments.onRequestPost({ request, env, ctx });
      return new Response("Method Not Allowed", { status: 405 });
    }

    if (url.pathname === "/api/subscribe") {
      if (request.method === "POST") return subscribe.onRequestPost({ request, env, ctx });
      return new Response("Method Not Allowed", { status: 405 });
    }

    return env.ASSETS.fetch(request);
  }
};
