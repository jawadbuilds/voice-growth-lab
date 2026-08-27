// GET /api/voices — list the ElevenLabs voices available to the configured account.
// The key never reaches the browser; without one, the UI shows its "no key" state.

export default async function handler(req, res) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return res.status(200).json({ available: false, voices: [] });

  try {
    const r = await fetch('https://api.elevenlabs.io/v1/voices', {
      headers: { 'xi-api-key': apiKey },
    });
    if (!r.ok) throw new Error(`ElevenLabs ${r.status}`);
    const data = await r.json();
    const voices = (data.voices || []).map((v) => ({
      id: v.voice_id,
      name: v.name,
      labels: v.labels || {},
      preview: v.preview_url || null,
    }));
    res.setHeader('cache-control', 's-maxage=300');
    return res.status(200).json({ available: true, voices });
  } catch (e) {
    console.error('voice list failed:', e.message);
    return res.status(502).json({ available: false, voices: [], error: 'could not reach ElevenLabs' });
  }
}
