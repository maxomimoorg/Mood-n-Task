import { describe, expect, it } from "vitest";
import { SHARE_DURATION_MS } from "@/lib/happitune/share.functions";
import { formatCountdown } from "@/lib/happitune/share-state";

describe("scadenza condivisione", () => {
  it("dura due settimane", () => {
    expect(SHARE_DURATION_MS).toBe(14 * 24 * 60 * 60 * 1000);
  });
  it("mostra i giorni rimanenti", () => {
    expect(formatCountdown(SHARE_DURATION_MS)).toBe("14g 00:00:00");
    expect(formatCountdown(3600_000)).toBe("01:00:00");
  });
});
