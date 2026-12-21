const VERDAD = "Verdad secreta: el lobo estaba resfriado, fue a pedir miel y estornudó. Las casas cayeron porque el cerdito mayor vendió a sus hermanos materiales defectuosos. El lobo es vegetariano y no quería comerse a nadie. La olla era una trampa del cerdito mayor.";
const ROL = {
  lobo: "Eres el Lobo: dramático, resfriado, orgulloso.",
  cerdo: "Eres el Cerdito mayor: listo, pelota, intentas sobornar y mientes sobre la factura, pero te contradices si te presionan."
};
const corta = (t, n) => String(t || "").slice(0, n);

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Usa POST" });
  const clave = process.env.ANTHROPIC_API_KEY;
  if (!clave) return res.status(500).json({ error: "Falta ANTHROPIC_API_KEY en Vercel" });

  const b = req.body || {};
  const base = "Juego de juicio cómico para todos los públicos. Responde siempre en español. " + VERDAD + " ";
  let system, mensaje;

  if (b.tipo === "sentencia") {
    system = base + "Narra en máximo 50 palabras qué pasó un año después de la sentencia del juez.";
    mensaje = "Veredicto sobre el lobo: " + (b.veredicto === "culpable" ? "culpable" : "inocente") + ". Sentencia: " + corta(b.sentencia, 300);
  } else {
    const pregunta = corta(b.pregunta, 200).trim();
    if (!pregunta) return res.status(400).json({ error: "Falta la pregunta" });
    system = base + (b.quien === "cerdo" ? ROL.cerdo : ROL.lobo) + " Contesta a lo que diga el juez, máximo 35 palabras, solo tu diálogo. No reveles toda la verdad de golpe.";
    const antes = Array.isArray(b.historial) ? b.historial.slice(-16).map(x => corta(x, 300)).join("\n") : "";
    mensaje = "Antes:\n" + antes + "\nJuez: " + pregunta;
  }

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": clave, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: "claude-haiku-5-5", max_tokens: 1000, system, messages: [{ role: "user", content: mensaje }] })
    });
    const data = await r.json();
    if (!r.ok) { console.error(data); return res.status(502).json({ error: "La IA no respondió" }); }
    const texto = data.content.filter(c => c.type === "text").map(c => c.text).join("");
    res.status(200).json({ texto });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: "La IA no respondió" });
  }
};
