import { describe, expect, it } from "vitest";
import { cardScore, countLines, parseActivities, validateBingoDraft } from "@/lib/bingo";

const nine = Array.from({ length: 9 }, (_, i) => `Atividade ${i + 1}`);

describe("new bingo rules", () => {
  it("accepts a 3x3 bingo with exactly 9 different activities", () => {
    expect(validateBingoDraft({ name: "Verão", size: 3, activities: nine })).toBeNull();
  });

  it("rejects a bingo whose activities do not fill the card", () => {
    expect(validateBingoDraft({ name: "Verão", size: 3, activities: nine.slice(0, 8) })).toContain(
      "exatamente 9",
    );
    expect(validateBingoDraft({ name: "Verão", size: 4, activities: nine })).toContain(
      "exatamente 16",
    );
  });

  it("rejects repeated activities and a missing name", () => {
    const repeated = [...nine.slice(0, 8), "atividade 1"];
    expect(validateBingoDraft({ name: "Verão", size: 3, activities: repeated })).toContain(
      "repetidas",
    );
    expect(validateBingoDraft({ name: "  ", size: 3, activities: nine })).toContain("nome");
  });

  it("allows cards from 3x3 up to 7x7 only", () => {
    const fill = (n: number) => Array.from({ length: n }, (_, i) => `A${i}`);
    expect(validateBingoDraft({ name: "Grande", size: 7, activities: fill(49) })).toBeNull();
    expect(validateBingoDraft({ name: "Enorme", size: 8, activities: fill(64) })).toContain(
      "tamanho",
    );
    expect(validateBingoDraft({ name: "Mini", size: 2, activities: fill(4) })).toContain("tamanho");
  });

  it("reads one activity per line and ignores blank lines", () => {
    expect(parseActivities(" Correr 5 km \n\n  Ler um livro\n")).toEqual([
      "Correr 5 km",
      "Ler um livro",
    ]);
  });
});

describe("scoring", () => {
  it("gives 1 point per completed activity when no line is complete", () => {
    expect(cardScore(3, [0, 1, 5])).toBe(3);
  });

  it("adds 3 extra points for each complete row, column or diagonal", () => {
    expect(cardScore(3, [0, 1, 2])).toBe(3 + 3); // top row
    expect(cardScore(3, [1, 4, 7])).toBe(3 + 3); // middle column
    expect(cardScore(3, [0, 4, 8])).toBe(3 + 3); // diagonal
    expect(cardScore(3, [2, 4, 6])).toBe(3 + 3); // other diagonal
  });

  it("counts every line of a full card: rows, columns and both diagonals", () => {
    const all = Array.from({ length: 9 }, (_, i) => i);
    expect(countLines(3, all)).toBe(8);
    expect(cardScore(3, all)).toBe(9 + 3 * 8);
  });
});
