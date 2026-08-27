# Voice Growth Lab

**Turn a marketing message into testable voice creative in minutes.**

A small experiment exploring how the [ElevenLabs](https://elevenlabs.io) API can fit directly into a marketer's creative-testing workflow.

**Live:** [voice-growth-lab-fawn.vercel.app](https://voice-growth-lab-fawn.vercel.app)

![Variant cards with scripts, voice controls and experiment notes](docs/images/vgl-variants.png)

## Why I built it

I previously worked on GTM for an AI voice-agent product, where ElevenLabs voices were part of the product stack — so most of my experience with voice generation was from the go-to-market side, one step removed. I wanted to use the API directly and answer a specific question: how would a growth marketer actually use voice generation day to day?

Not "can AI make audio" — obviously it can. The real workflow question is variant testing. A marketer who wants to test an audio ad today typically produces one script and one voiceover, because each one is expensive. That means no message testing, no tone testing, no voice testing. Voice generation collapses that cost, but only if the workflow exists.

## What it does

```mermaid
flowchart LR
    A[Campaign brief<br/>product · audience · message · CTA · tone] --> B[5 script variants<br/>one per angle]
    B --> C[Voice renders<br/>any voice × 5 delivery personas]
    C --> D[Compare side by side<br/>play · download · edit]
    D --> E[Experiment notes<br/>channel · hypothesis · winner]
```

1. **Brief in.** Product, objective, audience, core message, CTA, geography, tone.
2. **Scripts out.** Five short spoken-audio variants, one per angle: direct response, conversational, authority, curiosity, testimonial-style. Written by Claude when an API key is configured; otherwise a built-in template engine produces honest scaffolding, and the UI tells you which engine you're looking at. Every script is editable before rendering.
3. **Voices on.** Each variant renders through ElevenLabs with any voice on the account, plus a delivery persona (Executive, Conversational, Energetic, Calm, Premium) mapped to voice settings. Play inline, download the mp3.
4. **Notes down.** Per variant: target channel, hypothesis, observations, winner flag. Stored in your browser — this is an experiment log, not an analytics product.

## Why it matters for growth

Instead of one script and one voice asset per campaign, a marketer can produce a test matrix in minutes: five messages × several voices × five deliveries, each downloadable and ready to put behind a real audience. The interesting shift isn't production speed, it's that creative testing stops being gated on production at all.

## Stack

Vanilla HTML/CSS/JS + two Vercel serverless functions. No framework — it's a small internal tool and it should feel like one. ElevenLabs `eleven_multilingual_v2` for rendering, Claude (Haiku) for script writing, localStorage for state.

API keys live server-side only (`api/tts.js`, `api/scripts.js`); the browser never sees them.

## Running it

```bash
npm i -g vercel        # if needed
cp .env.example .env   # add ELEVENLABS_API_KEY (required for audio) and ANTHROPIC_API_KEY (optional)
vercel dev
```

Deploy with `vercel deploy --prod`; set the same env vars in the Vercel project.

## What I learned

- The delivery persona mattered more than I expected. The same script at stability 0.3 vs 0.75 reads as a different ad, which makes voice settings a legitimate test variable, not a technical detail.
- Honest fallbacks are worth building. The template engine exists so the tool works without any AI key — and labelling its output as scaffolding turned out to be a better UX than pretending.
- This is an experiment, not a product. There's no auth, no team features, no analytics. It answered my question: the workflow gap between "voice API exists" and "marketers test voice creative" is small, and mostly a UI problem.

Built with AI-assisted development (Claude Code) — I directed, reviewed and debugged rather than hand-writing every line.
