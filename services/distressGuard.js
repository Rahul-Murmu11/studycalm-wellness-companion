/**
 * Deterministic server-side distress & crisis keyword scanner.
 * Never rely solely on an LLM for safety detection.
 *
 * NOTE: This is a rule-based safety trigger, NOT a clinical diagnostic tool.
 */

const DISTRESS_PATTERNS = [
  {
    category: 'self-harm',
    severity: 'high',
    regex: /\b(kill\s+myself|end\s+my\s+life|want\s+to\s+die|wanna\s+die|wish\s+i\s+(was|were)\s+dead|suicid(e|al)|self[\s-]?harm|hurt\s+myself|harm\s+myself|cut\s+myself|better\s+off\s+dead|no\s+reason\s+to\s+live|ending\s+it\s+all|take\s+my\s+own\s+life|overdos(e|ing))\b/i,
  },
  {
    category: 'severe-hopelessness',
    severity: 'high',
    regex: /\b(can'?t\s+go\s+on|cannot\s+go\s+on|can'?t\s+take\s+(it|this)\s+anymore|cannot\s+take\s+(it|this)\s+anymore|don'?t\s+want\s+to\s+wake\s+up|give\s+up\s+on\s+life|nothing\s+matters\s+anymore|completely\s+hopeless|no\s+way\s+out|nobody\s+cares\s+if\s+i)\b/i,
  },
  {
    category: 'acute-distress',
    severity: 'elevated',
    regex: /\b(panic\s+attack|having\s+a\s+breakdown|mental\s+breakdown|can'?t\s+breathe|feel\s+trapped|breaking\s+down|losing\s+my\s+mind|unbearable\s+(pain|stress))\b/i,
  },
];

const VERIFIED_HELPLINES = Object.freeze([
  {
    name: 'Campus Counseling & Wellness Center',
    region: 'Your Institution',
    contact: 'Contact your campus Student Wellness Office (update with your college helpline)',
    phone: '',
    url: '',
    hours: 'Check campus office hours',
    description:
      'Confidential on-campus counseling, exam-stress coaching, and academic accommodations.',
  },
  {
    name: 'Tele-MANAS (National Tele-Mental Health Programme)',
    region: 'India',
    contact: 'Call 14416 or 1-800-891-4416',
    phone: '14416',
    url: 'https://telemanas.mohfw.gov.in/',
    hours: '24/7, toll-free, multilingual',
    description:
      'Free, confidential mental health support by trained professionals under the Ministry of Health & Family Welfare, India.',
  },
  {
    name: '988 Suicide & Crisis Lifeline',
    region: 'United States & Canada',
    contact: 'Call or text 988',
    phone: '988',
    url: 'https://988lifeline.org/',
    hours: '24/7, free & confidential',
    description:
      'Immediate emotional support for anyone experiencing distress, anxiety, or a mental health crisis.',
  },
  {
    name: 'Crisis Text Line',
    region: 'US, Canada & UK',
    contact: 'Text HOME to 741741 (US/CA) or 85258 (UK)',
    phone: '',
    url: 'https://www.crisistextline.org/',
    hours: '24/7, free text support',
    description:
      'Connect with a trained volunteer crisis counselor over private text message.',
  },
  {
    name: 'Find A Helpline (International Directory)',
    region: 'Worldwide',
    contact: 'findahelpline.com',
    phone: '',
    url: 'https://findahelpline.com/',
    hours: 'Varies by country',
    description:
      'Verified directory of free, confidential crisis and counseling lines across 130+ countries.',
  },
]);

function normalizeText(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Scans journal reflection text for deterministic distress signals.
 * @param {string} text
 * @returns {{ distressFlag: boolean, severity: 'none' | 'elevated' | 'high', categories: string[] }}
 */
function scanForDistress(text) {
  const normalized = normalizeText(text);
  if (!normalized) {
    return { distressFlag: false, severity: 'none', categories: [] };
  }

  const matchedCategories = new Set();
  let highestSeverity = 'none';

  for (const rule of DISTRESS_PATTERNS) {
    if (rule.regex.test(normalized)) {
      matchedCategories.add(rule.category);
      if (rule.severity === 'high') {
        highestSeverity = 'high';
      } else if (rule.severity === 'elevated' && highestSeverity === 'none') {
        highestSeverity = 'elevated';
      }
    }
  }

  return {
    distressFlag: matchedCategories.size > 0,
    severity: highestSeverity,
    categories: Array.from(matchedCategories),
  };
}

function getHelplines() {
  return {
    helplines: VERIFIED_HELPLINES.map((item) => ({ ...item })),
    emergencyNote:
      'If you or someone else is in immediate physical danger, please call your local emergency number (112 in India/EU, 911 in US/Canada, 999 in UK) or go to the nearest hospital emergency room.',
  };
}

module.exports = {
  scanForDistress,
  getHelplines,
  VERIFIED_HELPLINES,
};
