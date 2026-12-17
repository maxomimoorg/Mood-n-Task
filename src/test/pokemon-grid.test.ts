import { describe, expect, it } from "vitest";
import { getGridColumns } from "@/features/pokemon/grid";

describe("getGridColumns", () => {
  it("fino a 6 posseduti → 3 colonne", () => {
    expect(getGridColumns(0)).toBe(3);
    expect(getGridColumns(6)).toBe(3);
  });
  it("fino a 12 → 4 colonne", () => {
    expect(getGridColumns(7)).toBe(4);
    expect(getGridColumns(12)).toBe(4);
  });
  it("fino a 35 → 5 colonne", () => {
    expect(getGridColumns(13)).toBe(5);
    expect(getGridColumns(35)).toBe(5);
  });
  it("fino a 90 → 6 colonne", () => {
    expect(getGridColumns(36)).toBe(6);
    expect(getGridColumns(90)).toBe(6);
  });
  it("fino a 280 → 7 colonne", () => {
    expect(getGridColumns(91)).toBe(7);
    expect(getGridColumns(280)).toBe(7);
  });
  it("fino a 960 → 8 colonne", () => {
    expect(getGridColumns(281)).toBe(8);
    expect(getGridColumns(960)).toBe(8);
  });
  it("oltre 960 → 9 colonne", () => {
    expect(getGridColumns(961)).toBe(9);
    expect(getGridColumns(1410)).toBe(9);
  });
});
