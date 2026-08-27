// Voice Growth Lab — brief -> script variants -> voice renders -> experiment notes.
// State lives in localStorage only (scripts + notes; audio is never persisted).

const $ = (s, el = document) => el.querySelector(s);
const resultsEl = $('#results');
const engineEl = $('#engine');
const bannerEl = $('#keyBanner');

const PERSONAS = ['Conversational', 'Executive', 'Energetic', 'Calm', 'Premium'];
const FIELDS = ['product', 'objective', 'audience', 'message', 'cta', 'geography', 'tone'];

let voices = [];
let voicesAvailable = false;
let state = load() || { brief: {}, engine: null, variants: [] };

// ---------- persistence ----------
function load() {
  try { return JSON.parse(localStorage.getItem('vgl-state')); } catch { return null; }
}
function save() {
  try {
    const slim = { ...state, variants: state.variants.map(({ audioUrl, ...v }) => v) };
    localStorage.setItem('vgl-state', JSON.stringify(slim));
  } catch { /* private mode etc. — the app works without persistence */ }
}

// ---------- voices ----------
async function loadVoices() {
  try {
    const r = await fetch('/api/voices');
    const data = await r.json();
    voicesAvailable = !!data.available;
    voices = data.voices || [];
  } catch { voicesAvailable = false; }
  if (!voicesAvailable) {
    bannerEl.className = 'banner warn';
    bannerEl.textContent = 'Voice rendering is off: no ElevenLabs API key is configured on the server. Script generation still works; add ELEVENLABS_API_KEY to enable audio.';
  }
  render();
}

// ---------- generation ----------
$('#brief').addEventListener('submit', async (e) => {
  e.preventDefault();
  const brief = {};
  FIELDS.forEach((f) => { brief[f] = $('#f-' + f).value.trim(); });
  const btn = $('#generate');
  btn.disabled = true; btn.textContent = 'Writing variants…';
  try {
    const r = await fetch('/api/scripts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(brief),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || 'generation failed');
    state = {
      brief,
      engine: data.engine,
      variants: data.scripts.map((s) => ({
        angle: s.angle, text: s.text,
        voiceId: voices[0]?.id || '', persona: 'Conversational',
        notes: { channel: '', hypothesis: '', observations: '' }, winner: false,
      })),
    };
    save(); render();
  } catch (err) {
    bannerEl.className = 'banner err';
    bannerEl.textContent = 'Could not generate scripts: ' + err.message;
  } finally {
    btn.disabled = false; btn.textContent = 'Generate scripts';
  }
});

// ---------- rendering ----------
function render() {
  // restore brief fields
  FIELDS.forEach((f) => { if (state.brief[f]) $('#f-' + f).value = state.brief[f]; });

  engineEl.style.display = state.engine ? 'block' : 'none';
  if (state.engine === 'claude') engineEl.innerHTML = 'Variants written by <b>Claude</b>. Edit any script before rendering it.';
  if (state.engine === 'templates') engineEl.innerHTML = 'Variants from the <b>built-in template engine</b> (no AI key configured) — treat them as scaffolding and edit freely.';

  if (!state.variants.length) return; // keep the empty state markup

  resultsEl.innerHTML = '';
  state.variants.forEach((v, i) => {
    const card = document.createElement('div');
    card.className = 'variant' + (v.winner ? ' winner' : '');
    card.innerHTML = `
      <div class="v-head">
        <span class="v-angle">${esc(v.angle)}</span>
        <span class="v-count">${countWords(v.text)} words · ~${estSeconds(v.text)}s spoken</span>
      </div>
      <textarea class="v-script" rows="3" aria-label="Script for ${esc(v.angle)}">${esc(v.text)}</textarea>
      <div class="v-controls">
        <select class="v-voice" aria-label="Voice" ${voicesAvailable ? '' : 'disabled'}>
          ${voicesAvailable
            ? voices.map((vo) => `<option value="${esc(vo.id)}" ${vo.id === v.voiceId ? 'selected' : ''}>${esc(vo.name)}</option>`).join('')
            : '<option>No voices (key missing)</option>'}
        </select>
        <select class="v-persona" aria-label="Delivery persona">
          ${PERSONAS.map((p) => `<option ${p === v.persona ? 'selected' : ''}>${p}</option>`).join('')}
        </select>
        <button class="btn-render" ${voicesAvailable ? '' : 'disabled'}>Render voice</button>
        <button class="btn-ghost v-copy" type="button">Copy script</button>
      </div>
      <div class="v-audio"></div>
      <div class="v-error" role="alert"></div>
      <details class="notes">
        <summary>Experiment notes</summary>
        <div class="notes-grid">
          <div><label>Target channel</label><input class="n-channel" placeholder="LinkedIn audio ad" value="${esc(v.notes.channel)}"></div>
          <div><label>Hypothesis</label><input class="n-hypothesis" placeholder="Authority angle wins with ops buyers" value="${esc(v.notes.hypothesis)}"></div>
          <div class="full"><label>Observations</label><textarea class="n-observations" rows="2">${esc(v.notes.observations)}</textarea></div>
        </div>
        <div class="winner-row"><input type="checkbox" id="win-${i}" class="n-winner" ${v.winner ? 'checked' : ''}><label for="win-${i}" style="all:unset;cursor:pointer">Mark as winner</label></div>
      </details>`;

    const scriptEl = $('.v-script', card);
    scriptEl.addEventListener('input', () => {
      v.text = scriptEl.value;
      $('.v-count', card).textContent = `${countWords(v.text)} words · ~${estSeconds(v.text)}s spoken`;
      save();
    });
    $('.v-voice', card).addEventListener('change', (e) => { v.voiceId = e.target.value; save(); });
    $('.v-persona', card).addEventListener('change', (e) => { v.persona = e.target.value; save(); });
    $('.v-copy', card).addEventListener('click', async (e) => {
      await navigator.clipboard.writeText(v.text);
      e.target.textContent = 'Copied'; setTimeout(() => (e.target.textContent = 'Copy script'), 1200);
    });
    $('.btn-render', card).addEventListener('click', (e) => renderVoice(v, card, e.target));
    ['channel', 'hypothesis', 'observations'].forEach((k) => {
      $('.n-' + k, card).addEventListener('input', (e) => { v.notes[k] = e.target.value; save(); });
    });
    $('.n-winner', card).addEventListener('change', (e) => {
      v.winner = e.target.checked; card.classList.toggle('winner', v.winner); save();
    });

    resultsEl.appendChild(card);
  });
}

async function renderVoice(v, card, btn) {
  const errEl = $('.v-error', card);
  errEl.textContent = '';
  btn.disabled = true; btn.textContent = 'Rendering…';
  try {
    const r = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: v.text, voiceId: v.voiceId, persona: v.persona.toLowerCase() }),
    });
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      throw new Error(d.error || `render failed (${r.status})`);
    }
    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const voiceName = voices.find((x) => x.id === v.voiceId)?.name || 'voice';
    $('.v-audio', card).innerHTML = `
      <audio controls src="${url}"></audio>
      <div style="display:flex;gap:8px;margin-top:8px">
        <a class="btn-ghost" style="text-decoration:none;display:inline-block" download="${slug(v.angle)}-${slug(voiceName)}.mp3" href="${url}">Download mp3</a>
      </div>`;
  } catch (err) {
    errEl.textContent = err.message;
  } finally {
    btn.disabled = false; btn.textContent = 'Render voice';
  }
}

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const countWords = (t) => (t.trim() ? t.trim().split(/\s+/).length : 0);
const estSeconds = (t) => Math.max(1, Math.round(countWords(t) / 2.6)); // ~155 wpm speech
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

loadVoices();
