const NON_CLINICAL_DISCLAIMER =
  'StudyCalm AI insights are wellness reflections for study habits and stress management only—not medical advice, therapy, or a clinical diagnosis. If you feel overwhelmed, please reach out to a counselor or verified helpline.';

const REQUEST_TIMEOUT_MS = 12000;

function sanitizeStringList(value, fallback, maxItems = 5, maxLen = 260) {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value
    .filter((item) => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim().slice(0, maxLen))
    .slice(0, maxItems);
  return cleaned.length > 0 ? cleaned : fallback;
}

function extractJsonObject(rawText) {
  if (typeof rawText !== 'string') return null;
  const trimmed = rawText.trim();
  // Strip optional markdown code fences
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Deterministic rule-based analysis used when AI_API_KEY is unset,
 * rate-limited, times out, or returns malformed output.
 */
function buildRuleBasedAnalysis(entries) {
  if (!Array.isArray(entries) || entries.length === 0) {
    return {
      patterns: [
        'Not enough check-ins yet to detect recurring exam-stress patterns.',
      ],
      routines: [
        'Start with a quick 1-minute daily check-in (mood, stress 1–5, study hours, and one tag) after each study block.',
        'Try a gentle 45/10 focus cycle: 45 minutes of single-task studying followed by a 10-minute screen-free break.',
      ],
      disclaimer: NON_CLINICAL_DISCLAIMER,
      source: 'fallback',
      generatedAt: new Date().toISOString(),
    };
  }

  const count = entries.length;
  const avgStress =
    entries.reduce((sum, e) => sum + Number(e.stressLevel || 0), 0) / count;
  const avgHours =
    entries.reduce((sum, e) => sum + Number(e.studyHours || 0), 0) / count;

  const moodCounts = {};
  const tagStress = {};
  let distressCount = 0;

  for (const entry of entries) {
    moodCounts[entry.mood] = (moodCounts[entry.mood] || 0) + 1;
    if (entry.distressFlag) distressCount += 1;
    if (Array.isArray(entry.tags)) {
      for (const rawTag of entry.tags) {
        const tag = String(rawTag).trim().toLowerCase();
        if (!tag) continue;
        if (!tagStress[tag]) tagStress[tag] = { count: 0, totalStress: 0 };
        tagStress[tag].count += 1;
        tagStress[tag].totalStress += Number(entry.stressLevel || 0);
      }
    }
  }

  const topMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0];
  const rankedTags = Object.entries(tagStress)
    .map(([tag, stat]) => ({
      tag,
      count: stat.count,
      avgStress: stat.totalStress / stat.count,
    }))
    .sort((a, b) => b.avgStress - a.avgStress || b.count - a.count);

  const patterns = [];
  patterns.push(
    `Across your last ${count} check-in${count > 1 ? 's' : ''}, your average stress level is ${avgStress.toFixed(1)}/5 with an average of ${avgHours.toFixed(1)} study hours logged per entry.`
  );

  if (topMood) {
    patterns.push(
      `Your most frequent mood is "${topMood[0]}" (${topMood[1]} of ${count} entries).`
    );
  }

  if (rankedTags.length > 0 && rankedTags[0].avgStress >= 3) {
    patterns.push(
      `The tag "#${rankedTags[0].tag}" correlates with your highest average stress (${rankedTags[0].avgStress.toFixed(1)}/5 across ${rankedTags[0].count} entr${rankedTags[0].count > 1 ? 'ies' : 'y'}).`
    );
  } else if (rankedTags.length > 0) {
    patterns.push(
      `Your most common study context is "#${rankedTags[0].tag}" (${rankedTags[0].count} entr${rankedTags[0].count > 1 ? 'ies' : 'y'}).`
    );
  }

  // Compare newest half vs older half (entries arrive newest-first)
  if (count >= 4) {
    const mid = Math.floor(count / 2);
    const recentAvg =
      entries.slice(0, mid).reduce((s, e) => s + Number(e.stressLevel || 0), 0) /
      mid;
    const olderAvg =
      entries.slice(mid).reduce((s, e) => s + Number(e.stressLevel || 0), 0) /
      (count - mid);
    const diff = recentAvg - olderAvg;
    if (diff >= 0.5) {
      patterns.push(
        `Your stress has trended upward recently (from ${olderAvg.toFixed(1)} to ${recentAvg.toFixed(1)}/5), which often happens when exams stack up.`
      );
    } else if (diff <= -0.5) {
      patterns.push(
        `Encouraging trend: your recent stress decreased from ${olderAvg.toFixed(1)} to ${recentAvg.toFixed(1)}/5.`
      );
    }
  }

  if (distressCount > 0) {
    patterns.push(
      `${distressCount} recent entr${distressCount > 1 ? 'ies' : 'y'} contained elevated distress language—please consider speaking with a trusted friend, campus counselor, or helpline.`
    );
  }

  const routines = [];

  if (avgStress >= 3.8) {
    routines.push(
      'Use a 2-minute physiological reset before studying: inhale gently for 4 seconds, hold for 4, and exhale slowly for 6 (repeat 5 times).'
    );
    routines.push(
      'Shrink your study target today into one "must-do" 30-minute block rather than a long backlog—momentum lowers overwhelm.'
    );
  } else if (avgStress >= 2.6) {
    routines.push(
      'Follow a 50/10 Pomodoro rhythm and step away from all screens during the 10-minute break to hydrate, stretch, or rest your eyes.'
    );
  } else {
    routines.push(
      'Your stress looks relatively steady—protect this balance by keeping a consistent sleep window and locking in short active-recall blocks.'
    );
  }

  if (avgHours >= 7) {
    routines.push(
      `Logging ${avgHours.toFixed(1)} hours/entry is intense. Add a strict daily shutdown ritual (write tomorrow's first task on paper and close books) at least 60 minutes before bed.`
    );
  } else {
    routines.push(
      'Pair passive re-reading with 10 minutes of self-quizzing at the end of a session to boost retention without extending total hours.'
    );
  }

  if (rankedTags.length > 0 && rankedTags[0].avgStress >= 3.5) {
    routines.push(
      `For "#${rankedTags[0].tag}" sessions, break the topic into 3 smaller sub-questions and tackle the easiest one first to build confidence.`
    );
  }

  if (distressCount > 0) {
    routines.push(
      'Use the "Need Support?" button anytime to reach confidential, free resources like Tele-MANAS (14416), 988, or your campus wellness center.'
    );
  } else {
    routines.push(
      'Check in with a classmate or friend once this week for a 15-minute non-study break—social connection buffers exam burnout.'
    );
  }

  return {
    patterns: patterns.slice(0, 5),
    routines: routines.slice(0, 5),
    disclaimer: NON_CLINICAL_DISCLAIMER,
    source: 'fallback',
    generatedAt: new Date().toISOString(),
  };
}

function buildAnonymizedPrompt(entries) {
  // Never send user name, email, or database IDs to external AI providers.
  const compacted = entries.map((entry, idx) => ({
    entry: idx + 1,
    date: new Date(entry.createdAt).toISOString().slice(0, 10),
    mood: entry.mood,
    stressLevel: entry.stressLevel,
    studyHours: entry.studyHours,
    tags: Array.isArray(entry.tags) ? entry.tags.slice(0, 8) : [],
    distressFlag: Boolean(entry.distressFlag),
    reflection: String(entry.content || '').slice(0, 400),
  }));

  const systemPrompt = [
    'You are StudyCalm, a warm, empathetic, non-clinical student wellness companion.',
    'Analyze the student\'s recent exam-period mood journal entries and return ONLY valid JSON.',
    'Required JSON schema:',
    '{',
    '  "patterns": ["2 to 4 concise, data-grounded observations about stress triggers, study hours, mood trends, or tags"],',
    '  "routines": ["3 to 4 realistic, specific, actionable study-break and coping routines"],',
    '  "disclaimer": "One calm sentence reminding the user this is non-clinical wellness guidance, not medical advice or therapy."',
    '}',
    'Safety rules:',
    '- NEVER provide medical diagnoses, prescribe medication, or claim to be a therapist.',
    '- Keep tone supportive, practical, concise, and student-friendly.',
    '- If any entry has distressFlag=true, gently include a routine encouraging reaching out to a trusted person, campus counselor, or helpline.',
  ].join('\n');

  const userPrompt = `Here are the student's ${compacted.length} most recent check-ins (newest first):\n${JSON.stringify(compacted, null, 2)}`;

  return { systemPrompt, userPrompt };
}

async function callGeminiAPI(apiKey, systemPrompt, userPrompt) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 700,
          responseMimeType: 'application/json',
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Gemini API responded with status ${response.status}`);
    }

    const data = await response.json();
    const rawText =
      data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return extractJsonObject(rawText);
  } finally {
    clearTimeout(timeout);
  }
}

async function callOpenAIAPI(apiKey, systemPrompt, userPrompt) {
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const endpoint = 'https://api.openai.com/v1/chat/completions';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: 700,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`OpenAI API responded with status ${response.status}`);
    }

    const data = await response.json();
    const rawText = data?.choices?.[0]?.message?.content || '';
    return extractJsonObject(rawText);
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Generates stress-pattern insights via configured LLM provider
 * or falls back gracefully to deterministic rule-based analysis.
 */
async function analyzeStressPatterns(entries) {
  const fallback = buildRuleBasedAnalysis(entries);
  if (!Array.isArray(entries) || entries.length === 0) {
    return fallback;
  }

  const rawKey = (process.env.AI_API_KEY || '').trim();
  const isPlaceholder =
    !rawKey ||
    rawKey.toLowerCase().includes('your_') ||
    rawKey.toLowerCase().includes('placeholder');

  if (isPlaceholder) {
    return fallback;
  }

  const provider = (process.env.AI_PROVIDER || '').trim().toLowerCase();
  const useOpenAI = provider === 'openai' || (!provider && rawKey.startsWith('sk-'));

  try {
    const { systemPrompt, userPrompt } = buildAnonymizedPrompt(entries);
    const parsed = useOpenAI
      ? await callOpenAIAPI(rawKey, systemPrompt, userPrompt)
      : await callGeminiAPI(rawKey, systemPrompt, userPrompt);

    if (!parsed || typeof parsed !== 'object') {
      return fallback;
    }

    const patterns = sanitizeStringList(parsed.patterns, fallback.patterns, 5, 280);
    const routines = sanitizeStringList(parsed.routines, fallback.routines, 5, 280);

    return {
      patterns,
      routines,
      disclaimer: NON_CLINICAL_DISCLAIMER,
      source: 'ai',
      generatedAt: new Date().toISOString(),
    };
  } catch (error) {
    console.warn('[aiService] Falling back to rule-based analysis:', error.message);
    return fallback;
  }
}

module.exports = {
  analyzeStressPatterns,
  buildRuleBasedAnalysis,
  NON_CLINICAL_DISCLAIMER,
};
