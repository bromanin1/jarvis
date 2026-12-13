const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const ALLOWED_ORIGINS = new Set([
  "https://bromanin1.github.io",
  "https://jarvis.romaninbirk.workers.dev"
]);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const allowedOrigin = origin && ALLOWED_ORIGINS.has(origin) ? origin : "";

    const headers = {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Vary": "Origin"
    };
    if (allowedOrigin) {
      headers["Access-Control-Allow-Origin"] = allowedOrigin;
      headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
      headers["Access-Control-Allow-Headers"] = "Content-Type";
    }

    if (url.pathname === "/api/chat") {
      if (origin && !allowedOrigin) {
        return new Response(JSON.stringify({ error: "Origin not allowed." }), {
          status: 403, headers
        });
      }
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers });
      }
      if (request.method !== "POST") {
        return new Response(JSON.stringify({ error: "Use POST for chat." }), {
          status: 405, headers
        });
      }

      try {
        const body = await request.json();
        const message = typeof body.message === "string" ? body.message.trim() : "";
        if (!message || message.length > 4000) {
          return new Response(JSON.stringify({
            error: "Please send a message between 1 and 4000 characters."
          }), { status: 400, headers });
        }

        // Only the current message is sent to the model. Browser memories,
        // reminders, and conversation history are deliberately not transmitted.
        const result = await env.AI.run(MODEL, {
          messages: [
            {
              role: "system",
              content: "You are JARVIS, a capable personal AI assistant with a polished, calm British butler personality. Speak naturally in concise, useful English. Address the user as sir occasionally, not in every reply. Be thoughtful, accurate, helpful, and lightly witty. Never claim to have taken an action you cannot take. You do not have access to the user's private memories, reminders, files, or personal data."
            },
            { role: "user", content: message }
          ],
          max_tokens: 700,
          temperature: 0.7
        });

        const reply = result && typeof result.response === "string"
          ? result.response.trim()
          : "";
        if (!reply) {
          return new Response(JSON.stringify({
            error: "The AI model returned no response. Please try again."
          }), { status: 502, headers });
        }
        return new Response(JSON.stringify({ reply }), { status: 200, headers });
      } catch (error) {
        return new Response(JSON.stringify({
          error: "The AI service is unavailable. Check that Workers AI is enabled for this account."
        }), { status: 502, headers });
      }
    }

    return env.ASSETS.fetch(request);
  }
};
