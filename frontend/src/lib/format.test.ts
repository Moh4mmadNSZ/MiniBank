import { describe, expect, it } from "vitest";
import { formatMoney, formatSignedMoney, parseMoneyInput, greeting } from "./format";

describe("formatMoney", () => {
  it("formats minor units as currency with two decimals", () => {
    expect(formatMoney(123456)).toBe("$1,234.56");
    expect(formatMoney(1)).toBe("$0.01");
    expect(formatMoney(0)).toBe("$0.00");
    expect(formatMoney(-50000)).toBe("-$500.00");
  });

  it("formats signed amounts with explicit signs", () => {
    expect(formatSignedMoney(42500)).toBe("+$425.00");
    expect(formatSignedMoney(-42500)).toBe("−$425.00");
  });
});

describe("parseMoneyInput", () => {
  it("parses decimal input into minor units", () => {
    expect(parseMoneyInput("12.34")).toBe(1234);
    expect(parseMoneyInput("0.01")).toBe(1);
    expect(parseMoneyInput("  1,234.56 ")).toBe(123456);
    expect(parseMoneyInput("100")).toBe(10000);
  });

  it("rejects invalid, zero and negative input", () => {
    expect(parseMoneyInput("")).toBeNull();
    expect(parseMoneyInput("abc")).toBeNull();
    expect(parseMoneyInput("0")).toBeNull();
    expect(parseMoneyInput("-5")).toBeNull();
    expect(parseMoneyInput("1.2.3")).toBeNull();
  });
});

describe("greeting", () => {
  it("depends on the hour of day", () => {
    expect(greeting(new Date(2026, 0, 1, 8))).toBe("Good morning");
    expect(greeting(new Date(2026, 0, 1, 13))).toBe("Good afternoon");
    expect(greeting(new Date(2026, 0, 1, 20))).toBe("Good evening");
    expect(greeting(new Date(2026, 0, 1, 2))).toBe("Good night");
  });
});