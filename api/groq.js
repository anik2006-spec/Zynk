module.exports = async function handler(req, res) {
  const groqKey = process.env.GROQ_KEY;
  if (!groqKey) {
    return res.status(500).json({ error: "GROQ_KEY is not configured on Vercel." });
  }

  if (req.method === "GET") {
    try {
      const response = await fetch("https://api.groq.com/openai/v1/models", {
        headers: { Authorization: "Bearer " + groqKey }
      });
      const data = await response.json();
      return res.status(response.status).json(data);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  let body = req.body || {};
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: "Invalid JSON body." });
    }
  }
  const { model, prompt } = body;
  if (!model || !prompt) {
    return res.status(400).json({ error: "Missing model or prompt." });
  }

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + groqKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content: "You are a music recommendation assistant. Always reply with only a valid JSON array. No markdown, no backticks, no extra explanation at all."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 2048
      })
    });

    const data = await response.json();
    return res.status(response.status).json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
