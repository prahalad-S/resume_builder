const FILLER_OPENERS: Array<[RegExp, string]> = [
  [/^(?:was\s+)?responsible\s+for\s+(?:the\s+)?/i, "Led "],
  [/^duties\s+included\s+/i, "Managed "],
  [/^(?:was\s+)?in\s+charge\s+of\s+/i, "Directed "],
  [/^(?:was\s+)?tasked\s+with\s+/i, "Executed "],
  [/^helped\s+(?:to\s+|with\s+)?/i, "Contributed to "],
  [/^assisted\s+(?:in\s+|with\s+)?/i, "Supported "],
  [/^worked\s+on\s+/i, "Built "],
  [/^worked\s+with\s+/i, "Collaborated with "],
  [/^was\s+able\s+to\s+/i, ""],
  [/^successfully\s+/i, ""],
];

const GERUND_TO_PAST: Record<string, string> = {
  leading: "Led",
  managing: "Managed",
  building: "Built",
  designing: "Designed",
  developing: "Developed",
  creating: "Created",
  implementing: "Implemented",
  maintaining: "Maintained",
  improving: "Improved",
  optimizing: "Optimized",
  reducing: "Reduced",
  increasing: "Increased",
  launching: "Launched",
  coordinating: "Coordinated",
  mentoring: "Mentored",
  automating: "Automated",
  delivering: "Delivered",
  driving: "Drove",
  owning: "Owned",
  scaling: "Scaled",
};

function cleanWhitespaceAndSentence(text: string): string {
  let out = text
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:])/g, "$1")
    .replace(/\b(?:very|really|basically|actually|literally)\s+/gi, "")
    .replace(/\bin order to\b/gi, "to")
    .replace(/\ba lot of\b/gi, "multiple")
    .replace(/\bvarious different\b/gi, "various")
    .trim();

  if (!out) return "";
  out = out.charAt(0).toUpperCase() + out.slice(1);
  if (!/[.!?]$/.test(out)) {
    out += ".";
  }
  return out;
}

/**
 * 100% offline bullet polisher: strips weak filler phrases, upgrades gerunds to crisp
 * action verbs, normalizes spacing/punctuation, and never fabricates facts or metrics.
 */
export function polishBulletLocally(raw: string): string {
  let text = raw.replace(/^[\s•\-–—*]+/, "").trim();
  if (!text) return "";

  for (const [pattern, replacement] of FILLER_OPENERS) {
    if (pattern.test(text)) {
      text = text.replace(pattern, replacement).trim();
      break;
    }
  }

  // Upgrade leading gerund ("Led building..." -> "Built...", "Designing..." -> "Designed...")
  const ledGerund = text.match(/^(?:Led|Managed|Directed|Executed)\s+([a-z]+ing)\b/i);
  if (ledGerund) {
    const verb = GERUND_TO_PAST[ledGerund[1].toLowerCase()];
    if (verb) {
      text = text.replace(ledGerund[0], verb);
    }
  } else {
    const firstWord = text.match(/^([a-z]+ing)\b/i);
    if (firstWord) {
      const verb = GERUND_TO_PAST[firstWord[1].toLowerCase()];
      if (verb) {
        text = text.replace(firstWord[0], verb);
      }
    }
  }

  return cleanWhitespaceAndSentence(text);
}

export function polishBulletsLocally(bullets: string[]): string[] {
  return bullets.map(polishBulletLocally).filter(Boolean);
}

export function polishSummaryLocally(summary: string): string {
  const cleaned = summary
    .replace(/\b(?:I am a|I'm a)\s+/gi, "")
    .replace(/\b(?:My name is [^.]+\.)\s*/gi, "")
    .replace(/\b(?:seeking a challenging role|looking for an opportunity)\b/gi, "focused on high-impact roles")
    .replace(/\s+/g, " ")
    .trim();
  return cleanWhitespaceAndSentence(cleaned);
}
