import { env } from '../../config/env.js';

const ABUSIVE_PATTERNS = [
  /\b(fuck|shit|bitch|asshole|bastard|dick|cunt|slut|whore|idiot|moron|stupid\s+fool|motherfucker|madarchod|bhenchod|chutiya|gaandu|harami)\b/i,
  /\b(kill\s+yourself|die\s+you|hate\s+you|go\s+to\s+hell|racist|terrorist)\b/i,
  /(https?:\/\/\S+\s*){2,}/i, // spam links
  /(.)\1{9,}/i, // excessive repeated character spam
];

const SPAM_PHRASES = [
  /\b(buy\s+crypto|free\s+money|guaranteed\s+profit|click\s+here\s+now|telegram\s+channel)\b/i,
];

function deterministicCommentary(delivery, matchContext) {
  const { batter, bowler, runsBat, extraType, isWicket, wicketType, totalRuns } = delivery;
  const score = matchContext?.scoreText || '';

  if (isWicket) {
    const type = wicketType || 'out';
    return `WICKET! ${bowler} gets ${batter} (${type}) — big breakthrough for the bowling side${score ? `, ${score}` : ''}.`;
  }
  if (extraType === 'wide') {
    return `Wide ball from ${bowler}, straying outside the line; ${totalRuns} extra run(s) added to the total.`;
  }
  if (extraType === 'no-ball') {
    return `No-ball! ${bowler} oversteps and ${batter} collects ${runsBat} off the bat (${totalRuns} total).`;
  }
  if (extraType === 'bye' || extraType === 'leg-bye') {
    return `${extraType === 'leg-bye' ? 'Leg-bye' : 'Bye'} taken cleanly; the batters pinch ${totalRuns} run(s).`;
  }
  if (runsBat === 6) {
    return `MASSIVE SIX! ${batter} launches ${bowler} high over the ropes — clean timing and effortless power!`;
  }
  if (runsBat === 4) {
    return `CRACKING FOUR! ${batter} finds the gap off ${bowler} and races it away to the boundary.`;
  }
  if (runsBat === 3) {
    return `Great running between the wickets! ${batter} picks up three runs off ${bowler}.`;
  }
  if (runsBat === 2) {
    return `${batter} works ${bowler} into the deep and comes back comfortably for two.`;
  }
  if (runsBat === 1) {
    return `Tidy single from ${batter} off ${bowler}, keeping the scoreboard ticking.`;
  }
  return `Dot ball! ${bowler} keeps it tight and ${batter} defends solidly.`;
}

function localModerationCheck(text) {
  const trimmed = (text || '').trim();
  if (!trimmed) {
    return { allowed: false, reason: 'Message cannot be empty.', source: 'local-filter' };
  }
  if (trimmed.length > 280) {
    return { allowed: false, reason: 'Message exceeds 280 character limit.', source: 'local-filter' };
  }
  for (const rx of ABUSIVE_PATTERNS) {
    if (rx.test(trimmed)) {
      return {
        allowed: false,
        reason: 'Message blocked for abusive, harassing, or spam content.',
        source: 'local-ai-moderator',
      };
    }
  }
  for (const rx of SPAM_PHRASES) {
    if (rx.test(trimmed)) {
      return {
        allowed: false,
        reason: 'Message blocked as promotional spam.',
        source: 'local-ai-moderator',
      };
    }
  }
  const letters = trimmed.replace(/[^a-zA-Z]/g, '');
  if (letters.length >= 16) {
    const upper = letters.replace(/[^A-Z]/g, '').length;
    if (upper / letters.length > 0.85) {
      return {
        allowed: false,
        reason: 'Message blocked for excessive shouting (all caps).',
        source: 'local-ai-moderator',
      };
    }
  }
  return { allowed: true, reason: '', source: 'local-ai-moderator' };
}

async function callGemini(prompt, { maxTokens = 160, temperature = 0.2 } = {}) {
  if (!env.geminiApiKey) return null;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.geminiModel)}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(4500),
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: maxTokens,
        temperature,
      },
    }),
  });
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  return text || null;
}

async function callGroq(prompt, { maxTokens = 160, temperature = 0.2 } = {}) {
  if (!env.groqApiKey) return null;
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.groqApiKey}`,
    },
    signal: AbortSignal.timeout(4500),
    body: JSON.stringify({
      model: env.groqModel,
      messages: [{ role: 'user', content: prompt }],
      max_tokens: maxTokens,
      temperature,
    }),
  });
  if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content?.trim();
  return text || null;
}

async function runLLM(prompt, opts) {
  if (env.geminiApiKey) {
    try {
      const out = await callGemini(prompt, opts);
      if (out) return { text: out, source: 'gemini' };
    } catch {
      // Fallback below
    }
  }
  if (env.groqApiKey) {
    try {
      const out = await callGroq(prompt, opts);
      if (out) return { text: out, source: 'groq' };
    } catch {
      // Fallback below
    }
  }
  return null;
}

export async function generateBallCommentary(delivery, matchContext = {}) {
  const prompt = [
    'You are a concise cricket commentator.',
    'Write EXACTLY ONE exciting, accurate sentence describing ONLY this delivery.',
    'Do NOT invent statistics or events not present in the facts.',
    `Facts: batter=${delivery.batter}, bowler=${delivery.bowler}, runsBat=${delivery.runsBat}, extraType=${delivery.extraType}, runsExtra=${delivery.runsExtra}, totalRuns=${delivery.totalRuns}, isWicket=${delivery.isWicket}, wicketType=${delivery.wicketType || 'none'}, over=${delivery.overNumber}.${delivery.ballInOver}, score=${matchContext.scoreText || 'N/A'}.`,
  ].join(' ');

  const llm = await runLLM(prompt, { maxTokens: 70, temperature: 0.4 });
  if (llm?.text) {
    return { commentary: llm.text.replace(/\s+/g, ' ').trim(), source: llm.source };
  }
  return {
    commentary: deterministicCommentary(delivery, matchContext),
    source: 'local-grounded',
  };
}

export async function moderateChatMessage(text) {
  const local = localModerationCheck(text);
  if (!local.allowed) return local;

  if (env.geminiApiKey || env.groqApiKey) {
    const prompt = [
      'You are a strict chat moderator for a live family-friendly cricket match app.',
      'Return ONLY JSON: {"allowed": true|false, "reason": "short reason if blocked"}.',
      'Block hate speech, slurs, profanity, harassment, threats, spam, or scams. Allow normal cricket banter and excitement.',
      `Message: ${JSON.stringify(text)}`,
    ].join('\n');

    const llm = await runLLM(prompt, { maxTokens: 80, temperature: 0 });
    if (llm?.text) {
      try {
        const match = llm.text.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          if (typeof parsed.allowed === 'boolean') {
            return {
              allowed: parsed.allowed,
              reason: parsed.allowed ? '' : parsed.reason || 'Message flagged by AI moderation.',
              source: llm.source,
            };
          }
        }
      } catch {
        // Keep local result if LLM output isn't valid JSON
      }
    }
  }

  return local;
}

export async function answerWithLLM(question, factsJson) {
  if (!env.geminiApiKey && !env.groqApiKey) return null;
  const prompt = [
    'You are Krikbuzz Live Match Analyst.',
    'Answer the user question STRICTLY using the JSON match data below.',
    'If the answer is not directly available in the JSON data, reply EXACTLY with: REFUSE',
    'Never invent, guess, or extrapolate missing statistics.',
    'Keep the answer to 1-2 clear sentences.',
    `Match JSON: ${JSON.stringify(factsJson)}`,
    `Question: ${question}`,
  ].join('\n');

  const llm = await runLLM(prompt, { maxTokens: 120, temperature: 0 });
  if (!llm?.text) return null;
  return llm;
}
