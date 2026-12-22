import { describe, expect, it } from "vitest";
import { validateOwner, validateAmountMinor, validateTransfer } from "./validation";

describe("validateOwner", () => {
  it("accepts 2–40 characters after trimming", () => {
    expect(validateOwner("Sara")).toBeNull();
    expect(validateOwner("  Al  ")).toBeNull();
    expect(validateOwner("a".repeat(40))).toBeNull();
  });

  it("rejects too short, too long and blank names", () => {
    expect(validateOwner("A")).not.toBeNull();
    expect(validateOwner("")).not.toBeNull();
    expect(validateOwner("a".repeat(41))).not.toBeNull();
  });
});

describe("validateAmountMinor", () => {
  it("accepts the backend range 1..1e9", () => {
    expect(validateAmountMinor(1)).toBeNull();
    expect(validateAmountMinor(1_000_000_000)).toBeNull();
  });

  it("rejects null, zero, negatives and out-of-range values", () => {
    expect(validateAmountMinor(null)).not.toBeNull();
    expect(validateAmountMinor(0)).not.toBeNull();
    expect(validateAmountMinor(-100)).not.toBeNull();
    expect(validateAmountMinor(1_000_000_001)).not.toBeNull();
    expect(validateAmountMinor(1.5)).not.toBeNull();
  });
});

describe("validateTransfer", () => {
  it("passes for a valid draft", () => {
    expect(validateTransfer({ from: 1, to: 2, amountMinor: 500 })).toEqual({});
  });

  it("requires both accounts and an amount", () => {
    const errors = validateTransfer({ from: null, to: null, amountMinor: null });
    expect(errors.from).toBeDefined();
    expect(errors.to).toBeDefined();
    expect(errors.amountMinor).toBeDefined();
  });

  it("rejects self-transfers", () => {
    const errors = validateTransfer({ from: 3, to: 3, amountMinor: 100 });
    expect(errors.to).toMatch(/different/i);
  });
});