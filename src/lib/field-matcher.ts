export interface MatchResult {
  tag: string;
  matchedHeader: string | null;
  confidence: number;
  matchType: "exact" | "normalized" | "alias" | "fuzzy" | "auto_system" | "none";
}

const TAG_ALIASES: Record<string, string[]> = {
  "{{NAME}}": [
    "full name",
    "name",
    "student name",
    "attendee name",
    "attendee",
    "participant name",
    "participant",
    "recipient name",
    "recipient",
    "candidate",
  ],
  "{{COURSE}}": [
    "course",
    "course title",
    "course name",
    "program",
    "event",
    "workshop",
    "topic",
    "seminar",
    "track",
    "subject",
  ],
  "{{DATE}}": [
    "completion date",
    "issue date",
    "date",
    "awarded on",
    "event date",
    "graduated on",
    "awarded date",
  ],
  "{{SCORE}}": [
    "score",
    "grade",
    "percentage",
    "marks",
    "result",
    "distinction",
    "rank",
  ],
  "{{EMAIL}}": [
    "email",
    "email address",
    "recipient email",
    "student email",
    "contact email",
    "e-mail",
  ],
  "{{CERTIFICATE_ID}}": [
    "certificate id",
    "credential id",
    "cert id",
    "uuid",
    "unique id",
    "hash",
  ],
};

const NAME_EXCLUSION_TOKENS = ["course", "program", "workshop", "event", "organization", "company", "template"];

function findExactOrAliasMatch(
  availableHeaders: string[],
  usedHeaders: Set<string>,
  tag: string
): MatchResult | null {
  const rawTagKey = tag.replace(/^\{\{|\}\}$/g, "").toLowerCase();

  if (tag === "{{CERTIFICATE_ID}}") {
    const explicitHeader = availableHeaders.find(
      (h) => !usedHeaders.has(h) && (h.toLowerCase().includes("certificate") || h.toLowerCase() === "id")
    );
    if (explicitHeader) {
      usedHeaders.add(explicitHeader);
      return { tag, matchedHeader: explicitHeader, confidence: 95, matchType: "alias" };
    }
    return { tag, matchedHeader: "AUTO_GENERATED_HASH", confidence: 100, matchType: "auto_system" };
  }

  const exact = availableHeaders.find((h) => !usedHeaders.has(h) && h === tag);
  if (exact) {
    usedHeaders.add(exact);
    return { tag, matchedHeader: exact, confidence: 100, matchType: "exact" };
  }

  const normalized = availableHeaders.find(
    (h) => !usedHeaders.has(h) && h.trim().toLowerCase() === rawTagKey
  );
  if (normalized) {
    usedHeaders.add(normalized);
    return { tag, matchedHeader: normalized, confidence: 98, matchType: "normalized" };
  }

  const aliases = TAG_ALIASES[tag] || [];
  for (const alias of aliases) {
    const match = availableHeaders.find(
      (h) => !usedHeaders.has(h) && h.trim().toLowerCase() === alias
    );
    if (match) {
      usedHeaders.add(match);
      return { tag, matchedHeader: match, confidence: 95, matchType: "alias" };
    }
  }

  return null;
}

/**
 * Matches template placeholders to available CSV column headers
 */
export function matchColumnsToTags(
  availableHeaders: string[],
  tags: string[]
): Record<string, MatchResult> {
  const results: Record<string, MatchResult> = {};
  const usedHeaders = new Set<string>();

  // Pass 1: Resolve exact, normalized, and explicit aliases before any fuzzy substring matching.
  for (const tag of tags) {
    const match = findExactOrAliasMatch(availableHeaders, usedHeaders, tag);
    if (match) {
      results[tag] = match;
    }
  }

  // Pass 2: Fuzzy substring fallback for remaining unmatched tags.
  for (const tag of tags) {
    if (results[tag]) continue;
    const aliases = TAG_ALIASES[tag] || [];
    const fuzzy = availableHeaders.find((h) => {
      if (usedHeaders.has(h)) return false;
      const lowerH = h.toLowerCase();
      if (tag === "{{NAME}}" && NAME_EXCLUSION_TOKENS.some((tok) => lowerH.includes(tok))) {
        return false;
      }
      return aliases.some((a) => lowerH.includes(a) || a.includes(lowerH));
    });
    if (fuzzy) {
      usedHeaders.add(fuzzy);
      results[tag] = { tag, matchedHeader: fuzzy, confidence: 85, matchType: "fuzzy" };
    } else {
      results[tag] = { tag, matchedHeader: null, confidence: 0, matchType: "none" };
    }
  }

  return results;
}
