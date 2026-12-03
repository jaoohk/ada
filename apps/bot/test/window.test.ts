import { describe, expect, it } from "vitest";
import { SlidingWindow } from "../src/window.js";
import { levelFromXp, xpForLevel } from "../src/stats.js";

describe("SlidingWindow", () => {
  it("conta eventos dentro da janela", () => {
    const window = new SlidingWindow(1000, 2);
    expect(window.add("a", 0)).toBe(1);
    expect(window.add("a", 500)).toBe(2);
    expect(window.count("a", 900)).toBe(2);
  });

  it("descarta eventos fora da janela", () => {
    const window = new SlidingWindow(1000, 2);
    window.add("a", 0);
    window.add("a", 500);
    expect(window.count("a", 1600)).toBe(0);
    expect(window.add("a", 1600)).toBe(1);
  });

  it("marca exceeded acima do limite", () => {
    const window = new SlidingWindow(60_000, 3);
    window.add("g:1", 0);
    window.add("g:1", 100);
    window.add("g:1", 200);
    expect(window.exceeded("g:1", 300)).toBe(false);
    window.add("g:1", 300);
    expect(window.exceeded("g:1", 300)).toBe(true);
  });

  it("isola chaves diferentes", () => {
    const window = new SlidingWindow(1000, 1);
    window.add("a", 0);
    expect(window.count("b", 10)).toBe(0);
  });

  it("prune remove chaves antigas", () => {
    const window = new SlidingWindow(1000, 1);
    window.add("a", 0);
    window.prune(5000);
    expect(window.count("a", 5000)).toBe(0);
  });
});

describe("XP e nível", () => {
  it("segue floor(sqrt(xp/100))", () => {
    expect(levelFromXp(0)).toBe(0);
    expect(levelFromXp(99)).toBe(0);
    expect(levelFromXp(100)).toBe(1);
    expect(levelFromXp(399)).toBe(1);
    expect(levelFromXp(400)).toBe(2);
    expect(levelFromXp(2500)).toBe(5);
  });

  it("xpForLevel é o inverso", () => {
    for (const level of [1, 2, 5, 10]) {
      expect(levelFromXp(xpForLevel(level))).toBe(level);
    }
  });
});
