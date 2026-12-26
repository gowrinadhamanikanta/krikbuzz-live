import { answerWithLLM } from './ai.service.js';

const OUT_OF_SCOPE_PATTERNS = [
  /\b(weather|rain|temperature|forecast|humidity)\b/i,
  /\b(salary|net\s*worth|wife|girlfriend|married|age|birthday|height|instagram|twitter)\b/i,
  /\b(ticket|tickets|price|parking|broadcast|tv\s*channel|streaming\s*link)\b/i,
  /\b(umpire|referee|coach|owner|pitch\s*report|toss|next\s*match|tomorrow|yesterday|world\s*cup\s*winner|ipl\s*history)\b/i,
  /\b(who\s+will\s+win|predict|bet|odds|stock|president|capital\s+of|recipe|poem|joke|code)\b/i,
];

export function buildMatchFacts(match, scoreboard, deliveries) {
  const lastOver =
    scoreboard.oversSummary.length > 0
      ? scoreboard.oversSummary[scoreboard.oversSummary.length - 1]
      : null;
  const lastBall = deliveries.length > 0 ? deliveries[deliveries.length - 1] : null;

  return {
    title: match.title,
    venue: match.venue,
    status: match.status,
    battingTeam: match.battingTeam,
    bowlingTeam: match.bowlingTeam,
    score: `${scoreboard.totalRuns}/${scoreboard.wickets}`,
    overs: scoreboard.overs,
    maxOvers: scoreboard.maxOvers,
    runRate: scoreboard.runRate,
    target: scoreboard.target,
    runsNeeded: scoreboard.runsNeeded,
    requiredRunRate: scoreboard.requiredRunRate,
    ballsRemaining: scoreboard.ballsRemaining,
    fours: scoreboard.fours,
    sixes: scoreboard.sixes,
    extras: scoreboard.extras,
    topScorer: scoreboard.topScorer,
    topWicketTaker: scoreboard.topWicketTaker,
    batters: scoreboard.batters,
    bowlers: scoreboard.bowlers,
    fallOfWickets: scoreboard.fallOfWickets,
    lastOver,
    lastBall: lastBall
      ? {
          seq: lastBall.seq,
          over: `${lastBall.overNumber}.${lastBall.ballInOver}`,
          batter: lastBall.batter,
          bowler: lastBall.bowler,
          label: lastBall.displayLabel,
          totalRuns: lastBall.totalRuns,
          isWicket: lastBall.isWicket,
        }
      : null,
  };
}

function deterministicAnswer(question, facts) {
  const q = question.toLowerCase().trim();

  if (OUT_OF_SCOPE_PATTERNS.some((rx) => rx.test(q))) {
    return {
      refused: true,
      answer:
        "I can only answer questions using stored match data for this game. I don't have information to answer that question.",
      citations: [],
    };
  }

  if (facts.lastBall === null && /(top scorer|wicket|last ball|last over|batter|bowler)/.test(q)) {
    return {
      refused: true,
      answer: 'No deliveries have been recorded in this match yet, so I cannot compute that stat.',
      citations: ['deliveries:0'],
    };
  }

  // Top scorer
  if (/(top\s*scorer|highest\s*scorer|most\s*runs|leading\s*run|best\s*bat)/.test(q)) {
    const ts = facts.topScorer;
    if (!ts) {
      return { refused: true, answer: 'No batting data is stored yet.', citations: [] };
    }
    return {
      refused: false,
      answer: `${ts.name} is the top scorer with ${ts.runs} runs off ${ts.balls} balls (${ts.fours} fours, ${ts.sixes} sixes, SR ${ts.strikeRate}).`,
      citations: [`batters:${ts.name}`, `runs:${ts.runs}`],
    };
  }

  // Top wicket-taker / bowler
  if (/(most\s*wickets|top\s*wicket|best\s*bowler|leading\s*wicket|who\s*took\s*the\s*most)/.test(q)) {
    const tw = facts.topWicketTaker;
    if (!tw) {
      return { refused: true, answer: 'No bowling data is stored yet.', citations: [] };
    }
    return {
      refused: false,
      answer: `${tw.name} leads the bowling with ${tw.wickets} wicket(s) for ${tw.runs} runs in ${tw.overs} overs (economy ${tw.economy}).`,
      citations: [`bowlers:${tw.name}`, `wickets:${tw.wickets}`],
    };
  }

  // Run rate / required run rate
  if (/(required\s*run\s*rate|\brrr\b|runs\s*needed)/.test(q)) {
    if (!facts.target) {
      return {
        refused: true,
        answer: 'This is a first-innings match with no target set yet, so there is no required run rate.',
        citations: ['target:null'],
      };
    }
    return {
      refused: false,
      answer: `${facts.battingTeam} need ${facts.runsNeeded} runs from ${facts.ballsRemaining} legal balls at a required run rate of ${facts.requiredRunRate}.`,
      citations: [`target:${facts.target}`, `rrr:${facts.requiredRunRate}`],
    };
  }

  if (/(run\s*rate|\bcrr\b|scoring\s*rate)/.test(q)) {
    return {
      refused: false,
      answer: `The current run rate is ${facts.runRate} runs per over (${facts.score} in ${facts.overs} overs).`,
      citations: [`score:${facts.score}`, `overs:${facts.overs}`, `crr:${facts.runRate}`],
    };
  }

  // Boundaries
  if (/(how\s*many\s*six|total\s*six|\bsixes\b)/.test(q)) {
    return {
      refused: false,
      answer: `There have been ${facts.sixes} six(es) hit in this innings so far.`,
      citations: [`sixes:${facts.sixes}`],
    };
  }
  if (/(how\s*many\s*four|total\s*four|\bfours\b|boundar)/.test(q)) {
    return {
      refused: false,
      answer: `${facts.battingTeam} have hit ${facts.fours} four(s) and ${facts.sixes} six(es) (${facts.fours + facts.sixes} total boundaries).`,
      citations: [`fours:${facts.fours}`, `sixes:${facts.sixes}`],
    };
  }

  // Extras
  if (/(extra|wide|no[\s-]*ball|leg[\s-]*bye|\bbye\b)/.test(q)) {
    const e = facts.extras;
    return {
      refused: false,
      answer: `Total extras: ${e.total} (wides: ${e.wides}, no-balls: ${e.noBalls}, byes: ${e.byes}, leg-byes: ${e.legByes}).`,
      citations: [`extras:${e.total}`],
    };
  }

  // Wickets / fall of wickets
  if (/(fall\s*of\s*wicket|who\s*got\s*out|dismissed|how\s*many\s*wicket|wickets\s*fallen)/.test(q)) {
    if (!facts.fallOfWickets.length) {
      return {
        refused: false,
        answer: `No wickets have fallen yet. ${facts.battingTeam} are ${facts.score} in ${facts.overs} overs.`,
        citations: [`wickets:0`],
      };
    }
    const list = facts.fallOfWickets
      .map((f) => `${f.wicketNumber}. ${f.batter} (${f.score} in ${f.over})`)
      .join(', ');
    return {
      refused: false,
      answer: `${facts.fallOfWickets.length} wicket(s) have fallen: ${list}.`,
      citations: [`wickets:${facts.fallOfWickets.length}`],
    };
  }

  // Last ball / last over
  if (/(last\s*over|previous\s*over|recent\s*over|current\s*over)/.test(q)) {
    const lo = facts.lastOver;
    if (!lo) {
      return { refused: true, answer: 'No over data is stored yet.', citations: [] };
    }
    return {
      refused: false,
      answer: `Over ${lo.overNumber} (${lo.bowler}) has ${lo.runs} run(s) and ${lo.wickets} wicket(s) so far: [${lo.balls.join(', ')}].`,
      citations: [`over:${lo.overNumber}`],
    };
  }

  if (/(last\s*ball|latest\s*ball|previous\s*ball|recent\s*ball)/.test(q)) {
    const lb = facts.lastBall;
    return {
      refused: false,
      answer: `Ball #${lb.seq} (Over ${lb.over}): ${lb.bowler} to ${lb.batter} — ${lb.label} (${lb.totalRuns} run${lb.totalRuns === 1 ? '' : 's'}).`,
      citations: [`seq:${lb.seq}`],
    };
  }

  // Venue / teams / status
  if (/(venue|stadium|where\s*is\s*the\s*match|where\s*are\s*they\s*playing)/.test(q)) {
    return {
      refused: false,
      answer: `This match is being played at ${facts.venue}.`,
      citations: [`venue:${facts.venue}`],
    };
  }

  if (/(who\s*is\s*playing|teams|match\s*name|title)/.test(q)) {
    return {
      refused: false,
      answer: `${facts.title}: ${facts.battingTeam} are batting against ${facts.bowlingTeam} (status: ${facts.status}).`,
      citations: [`title:${facts.title}`],
    };
  }

  // Score / overs
  if (/(score|total\s*runs|how\s*many\s*runs|how\s*many\s*overs|\bovers\b|summary|status)/.test(q)) {
    return {
      refused: false,
      answer: `${facts.battingTeam} are ${facts.score} in ${facts.overs}/${facts.maxOvers} overs (CRR ${facts.runRate}).${facts.target ? ` Target: ${facts.target}, need ${facts.runsNeeded} off ${facts.ballsRemaining} balls.` : ''}`,
      citations: [`score:${facts.score}`, `overs:${facts.overs}`],
    };
  }

  // Specific player lookup
  const matchedBatter = facts.batters.find((b) =>
    q.includes(b.name.toLowerCase()) ||
    b.name.toLowerCase().split(' ').some((part) => part.length >= 4 && q.includes(part))
  );
  if (matchedBatter) {
    return {
      refused: false,
      answer: `${matchedBatter.name}: ${matchedBatter.runs} runs off ${matchedBatter.balls} balls (${matchedBatter.fours}×4, ${matchedBatter.sixes}×6, SR ${matchedBatter.strikeRate}, ${matchedBatter.out ? matchedBatter.dismissal : 'not out'}).`,
      citations: [`batters:${matchedBatter.name}`],
    };
  }

  const matchedBowler = facts.bowlers.find((bw) =>
    q.includes(bw.name.toLowerCase()) ||
    bw.name.toLowerCase().split(' ').some((part) => part.length >= 4 && q.includes(part))
  );
  if (matchedBowler) {
    return {
      refused: false,
      answer: `${matchedBowler.name}: ${matchedBowler.wickets} wicket(s) for ${matchedBowler.runs} runs in ${matchedBowler.overs} overs (economy ${matchedBowler.economy}).`,
      citations: [`bowlers:${matchedBowler.name}`],
    };
  }

  // Refuse anything that cannot be grounded in stored match data
  return {
    refused: true,
    answer:
      "I can't answer that from the stored match data. Try asking about the score, current run rate, top scorer, top wicket-taker, boundaries, extras, fall of wickets, last over, or a specific player.",
    citations: [],
  };
}

export async function askMatchQuestion(question, match, scoreboard, deliveries) {
  const cleanQuestion = String(question || '').trim();
  const facts = buildMatchFacts(match, scoreboard, deliveries);

  // Always block obvious out-of-scope questions first so the LLM cannot hallucinate
  if (OUT_OF_SCOPE_PATTERNS.some((rx) => rx.test(cleanQuestion))) {
    return {
      question: cleanQuestion,
      answer:
        "I can only answer questions using stored match data for this game. I don't have information to answer that question.",
      grounded: true,
      refused: true,
      source: 'guardrail',
      citations: [],
      dataAsOfSeq: scoreboard.lastSeq,
    };
  }

  const llm = await answerWithLLM(cleanQuestion, facts);
  if (llm?.text) {
    if (llm.text.toUpperCase().startsWith('REFUSE')) {
      return {
        question: cleanQuestion,
        answer:
          "I can't answer that from the stored match data. Try asking about the score, run rate, top scorer, wickets, extras, or recent overs.",
        grounded: true,
        refused: true,
        source: llm.source,
        citations: [],
        dataAsOfSeq: scoreboard.lastSeq,
      };
    }
    return {
      question: cleanQuestion,
      answer: llm.text,
      grounded: true,
      refused: false,
      source: llm.source,
      citations: [`seq:${scoreboard.lastSeq}`],
      dataAsOfSeq: scoreboard.lastSeq,
    };
  }

  const fallback = deterministicAnswer(cleanQuestion, facts);
  return {
    question: cleanQuestion,
    answer: fallback.answer,
    grounded: true,
    refused: fallback.refused,
    source: 'local-grounded',
    citations: fallback.citations,
    dataAsOfSeq: scoreboard.lastSeq,
  };
}
