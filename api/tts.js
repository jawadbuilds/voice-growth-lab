// POST /api/tts — render one script with one ElevenLabs voice, return playable audio.
// Server-side only so the API key is never exposed to the browser.

const PERSONAS = {
  // voice_settings per persona: stability ↓ = more expressive, style ↑ = more performative
  executive: { stability: 0.65, similarity_boost: 0.8, style: 0.15 },
  conversational: { stability: 0.45, similarity_boost: 0.75, style: 0.3 },
  energetic: { stability: 0.3, similarity_boost: 0.7, style: 0.6 },
  calm: { stability: 0.75, similarity_boost: 0.8, style: 0.05 },
  premium: { stability: 0.6, similarity_boost: 0.85, style: 0.25 },
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'ELEVENLABS_API_KEY is not configured on the server' });
  }

  const { text, voiceId, persona } = req.body || {};
  if (!text || !String(text).trim()) return res.status(400).json({ error: 'missing text' });
  if (!voiceId) return res.status(400).json({ error: 'missing voiceId' });
  const script = String(text).slice(0, 1200); // scripts are short by design; cap the spend

  const settings = PERSONAS[persona] || PERSONAS.conversational;

  try {
    const r = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: { 'xi-api-key': apiKey, 'content-type': 'application/json' },
        body: JSON.stringify({
          text: script,
          model_id: 'eleven_multilingual_v2',
          voice_settings: settings,
        }),
      }
    );
    if (!r.ok) {
      const detail = await r.text().catch(() => '');
      console.error('tts failed:', r.status, detail.slice(0, 200));
      return res.status(502).json({ error: `ElevenLabs returned ${r.status}` });
    }
    const audio = Buffer.from(await r.arrayBuffer());
    res.setHeader('content-type', 'audio/mpeg');
    res.setHeader('cache-control', 'no-store');
    return res.status(200).send(audio);
  } catch (e) {
    console.error('tts error:', e.message);
    return res.status(502).json({ error: 'could not reach ElevenLabs' });
  }
}
