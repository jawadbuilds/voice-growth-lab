// POST /api/scripts — turn a campaign brief into 5 short script variants.
// Uses Claude when ANTHROPIC_API_KEY is set; otherwise falls back to a built-in
// template engine so the app still works (the UI labels which engine produced them).

const ANGLES = [
  { key: 'direct', label: 'Direct response' },
  { key: 'conversational', label: 'Conversational' },
  { key: 'authority', label: 'Authority' },
  { key: 'curiosity', label: 'Curiosity' },
  { key: 'testimonial', label: 'Testimonial-style' },
];

function templateScripts(b) {
  // Honest fallback: assembled from the brief, no AI involved.
  const who = b.audience || 'your customers';
  const cta = b.cta || 'Learn more today';
  return [
    { angle: 'Direct response', text: `${b.message}. If you're ${lc(who)}, ${b.product} was built for you. ${cta}.` },
    { angle: 'Conversational', text: `Quick question for ${lc(who)}: what would it mean if ${lc(b.message)}? That's what ${b.product} does. ${cta}.` },
    { angle: 'Authority', text: `Teams like yours choose ${b.product} for one reason: ${lc(b.message)}. Built for ${lc(who)}. ${cta}.` },
    { angle: 'Curiosity', text: `There's a reason ${lc(who)} keep hearing about ${b.product}. ${b.message}. Find out why. ${cta}.` },
    { angle: 'Testimonial-style', text: `"We tried ${b.product} because ${lc(b.message)} sounded too good to be true. It wasn't." Join ${lc(who)} who already switched. ${cta}.` },
  ];
}

const lc = (s) => (s && !/^[A-Z]{2}/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s); // leave acronyms (US, UK) alone

async function claudeScripts(brief, apiKey) {
  const model = process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5-20251001';
  const prompt = `You write short spoken-audio ad scripts. Write 5 variants for this campaign, one per angle: ${ANGLES.map((a) => a.label).join(', ')}.

Product: ${brief.product}
Objective: ${brief.objective}
Target audience: ${brief.audience}
Core message: ${brief.message}
Call to action: ${brief.cta}
Geography / market: ${brief.geography || 'not specified'}
Tone: ${brief.tone || 'neutral'}

Rules: each script is 2-4 sentences, written to be SPOKEN aloud (contractions, natural rhythm, no headlines or emoji), ends with the call to action, and stays under 60 words. If the geography implies a non-English market, still write in English unless the brief says otherwise.

Reply with ONLY a JSON array: [{"angle": "...", "text": "..."}] — 5 items, angles in the order given.`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({ model, max_tokens: 1500, messages: [{ role: 'user', content: prompt }] }),
  });
  if (!res.ok) throw new Error(`Claude API ${res.status}`);
  const data = await res.json();
  const raw = (data.content || []).map((c) => c.text || '').join('');
  const match = raw.match(/\[[\s\S]*\]/);
  if (!match) throw new Error('unparseable response');
  const arr = JSON.parse(match[0]);
  if (!Array.isArray(arr) || arr.length < 3) throw new Error('too few variants');
  return arr.slice(0, 5).map((v, i) => ({ angle: v.angle || ANGLES[i].label, text: String(v.text || '').trim() }));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const b = req.body || {};
  for (const f of ['product', 'message']) {
    if (!b[f] || !String(b[f]).trim()) return res.status(400).json({ error: `missing field: ${f}` });
  }
  const brief = {};
  for (const f of ['product', 'objective', 'audience', 'message', 'cta', 'geography', 'tone']) {
    brief[f] = String(b[f] || '').slice(0, 300).trim();
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (apiKey) {
    try {
      const scripts = await claudeScripts(brief, apiKey);
      return res.status(200).json({ engine: 'claude', scripts });
    } catch (e) {
      console.error('claude generation failed, using templates:', e.message);
    }
  }
  return res.status(200).json({ engine: 'templates', scripts: templateScripts(brief) });
}
