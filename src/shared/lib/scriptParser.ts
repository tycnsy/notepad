import type { BulletTodo, ParsedBullet, ParsedGroup, ParsedScript } from "../types";

const ABBREVIATIONS = new Set([
  "mr",
  "mrs",
  "ms",
  "dr",
  "prof",
  "sr",
  "jr",
  "vs",
  "etc",
  "e.g",
  "i.e",
  "u.s",
  "u.k",
]);

export function normalizeBulletText(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

export function hashBulletText(text: string): string {
  const normalized = normalizeBulletText(text);
  let hash = 5381;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 33) ^ normalized.charCodeAt(i);
  }
  return (hash >>> 0).toString(16);
}

export function markdownToPlainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]+`/g, (match) => match.slice(1, -1))
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^[-*+]\s+/gm, "")
    .replace(/^\d+\.\s+/gm, "")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/~~(.*?)~~/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isAbbreviationEnding(fragment: string): boolean {
  const trimmed = fragment.trim();
  const match = trimmed.match(/([A-Za-z.]+)\.$/);
  if (!match) return false;
  const token = match[1].replace(/\./g, "").toLowerCase();
  return ABBREVIATIONS.has(token);
}

export function splitIntoSentences(text: string): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const rawParts = normalized.split(/(?<=[.!?])\s+(?=[A-Z0-9"('])/);
  const sentences: string[] = [];
  let buffer = "";

  for (const part of rawParts) {
    const candidate = buffer ? `${buffer} ${part}` : part;
    if (buffer && isAbbreviationEnding(buffer)) {
      buffer = candidate;
      continue;
    }
    if (buffer) {
      sentences.push(buffer.trim());
    }
    buffer = part;
  }

  if (buffer) {
    sentences.push(buffer.trim());
  }

  return sentences.filter((sentence) => sentence.length > 0);
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export const READING_WORDS_PER_MINUTE = 200;

export function formatReadingTime(wordCount: number): string {
  const totalSeconds = Math.round((wordCount / READING_WORDS_PER_MINUTE) * 60);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m${seconds.toString().padStart(2, "0")}s`;
}

export function packSentencesIntoBullets(
  sentences: string[],
  minWordsPerBullet: number,
): string[] {
  if (sentences.length === 0) return [];

  const bullets: string[] = [];
  let current: string[] = [];

  for (const sentence of sentences) {
    current.push(sentence);
    const combined = current.join(" ");

    if (countWords(combined) >= minWordsPerBullet) {
      bullets.push(combined);
      current = [];
    }
  }

  if (current.length > 0) {
    bullets.push(current.join(" "));
  }

  return bullets;
}

function resolveDoneState(
  index: number,
  hash: string,
  todos: BulletTodo[],
): boolean {
  const byIndex = todos.find((todo) => todo.bulletIndex === index);
  if (byIndex) {
    return byIndex.bulletHash === hash ? byIndex.done : false;
  }
  const byHash = todos.find((todo) => todo.bulletHash === hash);
  return byHash?.done ?? false;
}

export function groupBullets(bullets: ParsedBullet[], groupSize: number): ParsedGroup[] {
  const groups: ParsedGroup[] = [];
  for (let i = 0; i < bullets.length; i += groupSize) {
    groups.push({
      index: groups.length + 1,
      bullets: bullets.slice(i, i + groupSize),
    });
  }
  return groups;
}

export function isFullGroup(
  group: ParsedGroup,
  groupSize: number,
  minWordsPerBullet: number,
): boolean {
  if (group.bullets.length !== groupSize) return false;
  return group.bullets.every((bullet) => countWords(bullet.text) >= minWordsPerBullet);
}

export function countFullIncompleteGroups(
  groups: ParsedGroup[],
  groupSize: number,
  minWordsPerBullet: number,
): number {
  return groups.filter(
    (group) =>
      isFullGroup(group, groupSize, minWordsPerBullet) &&
      group.bullets.some((bullet) => !bullet.done),
  ).length;
}

export function findCurrentGroupIndex(groups: ParsedGroup[]): {
  currentGroupIndex: number;
  allComplete: boolean;
} {
  if (groups.length === 0) {
    return { currentGroupIndex: 0, allComplete: true };
  }

  for (let i = 0; i < groups.length; i += 1) {
    const hasIncomplete = groups[i].bullets.some((bullet) => !bullet.done);
    if (hasIncomplete) {
      return { currentGroupIndex: groups[i].index, allComplete: false };
    }
  }

  return { currentGroupIndex: groups[groups.length - 1].index, allComplete: true };
}

export function parseScript(
  rawMarkdown: string,
  minWordsPerBullet: number,
  groupSize: number,
  todos: BulletTodo[],
): ParsedScript {
  const plainText = markdownToPlainText(rawMarkdown);
  const sentences = splitIntoSentences(plainText);
  const bulletTexts = packSentencesIntoBullets(sentences, minWordsPerBullet);

  const bullets: ParsedBullet[] = bulletTexts.map((text, index) => {
    const hash = hashBulletText(text);
    return {
      index,
      text,
      hash,
      done: resolveDoneState(index, hash, todos),
    };
  });

  const effectiveGroupSize = Math.max(1, groupSize);
  const groups = groupBullets(bullets, effectiveGroupSize);
  const { currentGroupIndex, allComplete } = findCurrentGroupIndex(groups);
  const fullIncompleteGroupCount = countFullIncompleteGroups(
    groups,
    effectiveGroupSize,
    minWordsPerBullet,
  );

  return {
    bullets,
    groups,
    currentGroupIndex,
    allComplete,
    fullIncompleteGroupCount,
  };
}
