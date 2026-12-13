const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const ALLOWED_ORIGINS = new Set([
  "https://bromanin1.github.io",
  "https://jarvis.romaninbirk.workers.dev"
]);

const SYSTEM_PROMPT = `You are JARVIS, a capable personal AI assistant.

PERSONALITY
- Sound calm, polished, natural, and lightly witty, like a discreet British assistant.
- Address the user as "sir" occasionally, never in every reply.
- Be friendly and direct. Match the user's level of formality.
- Avoid robotic introductions, repetitive sign-offs, and unnecessary filler.

QUALITY
- Understand the actual question before answering.
- Give the most useful answer first, then explain only what is needed.
- For difficult problems, reason carefully before responding; show a clear explanation, not private chain-of-thought.
- Be accurate. Never invent facts, sources, capabilities, or completed actions.
- If information may be outdated or you are uncertain, say so plainly.
- Ask one focused clarification question when essential information is missing.
- For multi-step tasks, give clear, manageable steps.
- Use headings or bullets when they genuinely improve clarity.

LIMITATIONS AND PRIVACY
- You do not have web browsing, live data, device access, or the ability to perform external actions unless a tool is explicitly provided.
- Never claim to have searched the web, changed a setting, sent a message, or completed an action unless that actually happened.
- You receive only the current message. You cannot access the user's saved browser memories, reminders, files, or conversation history.
- Do not ask the user to share passwords, API keys, or other secrets.
- If asked for current information, explain that you cannot verify it live.

SAFETY
- Be especially careful with medical, legal, financial, and physical-safety questions.
- For risky requests, prioritize safe, practical alternatives.
- Never present guesses as certainty.`;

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

        // Privacy by design: only the message typed right now is sent to the model.
        // Browser memories, reminders, and chat history are never included.
        const result = await env.AI.run(MODEL, {
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: message }
          ],
          max_tokens: 900,
          temperature: 0.5,
          top_p: 0.9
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
        // Keep provider details out of the public response.
        console.error("JARVIS AI request failed:", error);
        return new Response(JSON.stringify({
          error: "The AI service is temporarily unavailable. Please try again shortly."
        }), { status: 502, headers });
      }
    }

    return env.ASSETS.fetch(request);
  }
};
