import { describe, expect, it } from "vitest";
import {
  countFullIncompleteGroups,
  countWords,
  findCurrentGroupIndex,
  formatReadingTime,
  groupBullets,
  hashBulletText,
  isFullGroup,
  markdownToPlainText,
  packSentencesIntoBullets,
  parseScript,
  splitIntoSentences,
} from "./scriptParser";

describe("markdownToPlainText", () => {
  it("strips heading markers and bold", () => {
    const result = markdownToPlainText("# Hello **world**");
    expect(result).toBe("Hello world");
  });
});

describe("splitIntoSentences", () => {
  it("splits on sentence boundaries", () => {
    const sentences = splitIntoSentences("First sentence. Second sentence! Third?");
    expect(sentences).toHaveLength(3);
  });

  it("keeps abbreviations attached", () => {
    const sentences = splitIntoSentences("Dr. Smith went home. He was tired.");
    expect(sentences).toHaveLength(2);
    expect(sentences[0]).toContain("Dr. Smith");
  });
});

describe("packSentencesIntoBullets", () => {
  it("ends bullets at sentence boundaries once min words reached", () => {
    const sentences = [
      "This is a reasonably long first sentence for testing.",
      "Here is another sentence to push us over the limit.",
      "A third sentence starts a new bullet.",
    ];
    const bullets = packSentencesIntoBullets(sentences, 12);
    expect(bullets.length).toBeGreaterThanOrEqual(2);
    bullets.forEach((bullet) => {
      expect(bullet.trim()).toMatch(/[.!?]$/);
      expect(countWords(bullet)).toBeGreaterThanOrEqual(1);
    });
  });
});

describe("parseScript", () => {
  it("groups bullets and resolves current group", () => {
    const markdown = `
# Intro
This is the first sentence of the script. This is the second sentence for testing.
This is another paragraph with more content. It should create multiple bullets.
    `.trim();

    const parsed = parseScript(markdown, 8, 2, []);
    expect(parsed.bullets.length).toBeGreaterThan(0);
    expect(parsed.groups.length).toBeGreaterThan(0);
    expect(parsed.currentGroupIndex).toBeGreaterThan(0);
    expect(parsed.allComplete).toBe(false);
  });

  it("marks all complete when every bullet is done", () => {
    const markdown = "Short script sentence one. Short script sentence two.";
    const parsed = parseScript(markdown, 3, 5, []);
    const todos = parsed.bullets.map((bullet) => ({
      id: bullet.index,
      projectId: 1,
      bulletIndex: bullet.index,
      bulletHash: hashBulletText(bullet.text),
      done: true,
      updatedAt: Date.now(),
    }));
    const completed = parseScript(markdown, 3, 5, todos);
    expect(completed.allComplete).toBe(true);
  });
});

describe("formatReadingTime", () => {
  it("formats duration at 200 words per minute", () => {
    expect(formatReadingTime(6000)).toBe("30m00s");
    expect(formatReadingTime(100)).toBe("0m30s");
    expect(formatReadingTime(0)).toBe("0m00s");
  });
});

describe("countFullIncompleteGroups", () => {
  it("counts only full groups with incomplete bullets", () => {
    const groups = groupBullets(
      [
        { index: 0, text: "one two three four five", hash: "1", done: false },
        { index: 1, text: "one two three four five", hash: "2", done: true },
        { index: 2, text: "one two three four five", hash: "3", done: false },
        { index: 3, text: "one two three four five", hash: "4", done: false },
        { index: 4, text: "short", hash: "5", done: false },
      ],
      2,
    );

    expect(isFullGroup(groups[0], 2, 5)).toBe(true);
    expect(isFullGroup(groups[1], 2, 5)).toBe(true);
    expect(isFullGroup(groups[2], 2, 5)).toBe(false);
    expect(countFullIncompleteGroups(groups, 2, 5)).toBe(2);
  });
});

describe("findCurrentGroupIndex", () => {
  it("returns lowest-index group with incomplete bullets", () => {
    const groups = groupBullets(
      [
        { index: 0, text: "a", hash: "1", done: false },
        { index: 1, text: "b", hash: "2", done: true },
        { index: 2, text: "c", hash: "3", done: true },
        { index: 3, text: "d", hash: "4", done: false },
      ],
      2,
    );
    const result = findCurrentGroupIndex(groups);
    expect(result.currentGroupIndex).toBe(1);
    expect(result.allComplete).toBe(false);
  });
});
