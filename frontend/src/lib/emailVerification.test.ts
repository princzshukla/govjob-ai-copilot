import { describe, expect, it } from "vitest";
import {
  isValidOtp,
  RESEND_COOLDOWN_SECONDS,
  sanitizeOtpInput,
} from "./emailVerification";

describe("sanitizeOtpInput", () => {
  it("strips letters, spaces and punctuation", () => {
    expect(sanitizeOtpInput("12a 3-45!6")).toBe("123456");
    expect(sanitizeOtpInput("abc")).toBe("");
  });

  it("slices to six digits", () => {
    expect(sanitizeOtpInput("12345678")).toBe("123456");
  });

  it("preserves leading zeros", () => {
    expect(sanitizeOtpInput("001234")).toBe("001234");
    expect(sanitizeOtpInput("000001")).toBe("000001");
  });
});

describe("isValidOtp", () => {
  it("accepts exactly six ASCII digits, including leading zeros", () => {
    expect(isValidOtp("123456")).toBe(true);
    expect(isValidOtp("001234")).toBe(true);
  });

  it("rejects wrong lengths, letters and non-ASCII digits", () => {
    expect(isValidOtp("")).toBe(false);
    expect(isValidOtp("12345")).toBe(false);
    expect(isValidOtp("1234567")).toBe(false);
    expect(isValidOtp("12345a")).toBe(false);
    expect(isValidOtp("١٢٣٤٥٦")).toBe(false);
    expect(isValidOtp("１２３４５６")).toBe(false);
  });
});

describe("RESEND_COOLDOWN_SECONDS", () => {
  it("is 45 seconds", () => {
    expect(RESEND_COOLDOWN_SECONDS).toBe(45);
  });
});
