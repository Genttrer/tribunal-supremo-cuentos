
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      error: "Método no permitido."
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "Falta configurar GEMINI_API_KEY en Vercel."
    });
  }

  try {
    const {
      caseTitle,
      caseContext,
      character,
      side,
      history = [],
      question
    } = req.body || {};

    if (!character || !question) {
      return res.status(400).json({
        error: "Falta el personaje o la pregunta."
      });
    }

    const prompt = `Eres ${character}, un personaje del cuento "${caseTitle}".
Contexto: ${caseContext}
Tu papel: ${side === "prosecutor" ? "acusador" : "acusado"}.
Responde en español, con personalidad de cuento, de forma natural y breve.
No decidas la sentencia: el usuario es el juez.
Contesta directamente a las preguntas y mantente en tu personaje.`;

    const contents = [
      ...history.slice(-12).map(item => ({
        role: item.role === "model" ? "model" : "user",
        parts: [{ text: String(item.content || "") }]
      })),
      {
        role: "user",
        parts: [{
          text: `${prompt}\nPregunta del juez: ${question}`
        }]
      }
    ];

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents,
          generationConfig: {
            temperature: 0.85,
            maxOutputTokens: 300
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(502).json({
        error: "Gemini no ha podido responder."
      });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!reply) {
      return res.status(502).json({
        error: "Respuesta vacía de Gemini."
      });
    }

    return res.status(200).json({ reply });

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      error: "Error interno del servidor."
    });
  }
}
