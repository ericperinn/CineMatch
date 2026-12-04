import { letterboxdRatingToInt } from "./rating-converter";

describe("letterboxdRatingToInt", () => {
  it.each([
    [0.5, 1],
    [3, 6],
    [4, 8],
    [4.5, 9],
    [5, 10],
  ])("maps %p stars to %p", (stars, expected) => {
    expect(letterboxdRatingToInt(stars)).toBe(expected);
  });

  it("clamps out-of-range values", () => {
    expect(letterboxdRatingToInt(7)).toBe(10);
    expect(letterboxdRatingToInt(-1)).toBe(0);
  });

  it("returns null for missing ratings", () => {
    expect(letterboxdRatingToInt(null)).toBeNull();
    expect(letterboxdRatingToInt(undefined)).toBeNull();
    expect(letterboxdRatingToInt(Number.NaN)).toBeNull();
  });
});
