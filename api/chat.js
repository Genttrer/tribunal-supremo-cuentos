const CASOS = [
  { verdad: "El lobo, resfriado, estornudó sin querer. Las casas cayeron porque el cerdito mayor vendió a sus hermanos materiales defectuosos. El lobo es inocente.", lobo: "Eres el Lobo: dramático y resfriado.", cerdo: "Eres el Cerdito mayor: pelota y tramposo, mientes sobre la factura." },
  { verdad: "Ricitos entró sin permiso, se comió la sopa y rompió la silla. Es culpable.", lobo: "Eres Ricitos de Oro, la acusada: caprichosa y con excusas.", cerdo: "Eres Papá Oso, el acusador: gruñón y tierno." },
  { verdad: "La bruja construyó la casa de dulce como trampa y encerró a Hansel. Es culpable.", lobo: "Eres la Bruja, la acusada: te haces la ancianita adorable.", cerdo: "Eres Gretel, la acusadora: lista y valiente." },
  { verdad: "El lobo encerró a la abuela en el armario para comerse la merienda y se puso su camisón. Es culpable.", lobo: "Eres el Lobo, el acusado: actor exagerado.", cerdo: "Eres Caperucita, la acusadora: descarada y observadora." }
];
const corta = (t, n) => String(t || "").slice(0, n);

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Usa POST" });
  const clave = process.env.ANTHROPIC_API_KEY;
  if (!clave) return res.status(500).json({ error: "Falta ANTHROPIC_API_KEY en Vercel" });

  const b = req.body || {};
  const c = CASOS[b.caso] || CASOS[0];
  const base = "Juego de juicio cómico para todos los públicos. Responde siempre en español. " + "Verdad secreta: " + c.verdad + " ";
  let system, mensaje;

  if (b.tipo === "sentencia") {
    system = base + "Narra en máximo 50 palabras qué pasó un año después de la sentencia del juez.";
    mensaje = "Veredicto sobre el acusado: " + (b.veredicto === "culpable" ? "culpable" : "inocente") + ". Sentencia: " + corta(b.sentencia, 300);
  } else {
    const pregunta = corta(b.pregunta, 200).trim();
    if (!pregunta) return res.status(400).json({ error: "Falta la pregunta" });
    system = base + (b.quien === "cerdo" ? c.cerdo : c.lobo) + " Contesta a lo que diga el juez, máximo 35 palabras, solo tu diálogo. No reveles toda la verdad de golpe.";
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
