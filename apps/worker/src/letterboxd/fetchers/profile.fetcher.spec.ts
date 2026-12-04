import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ProfileFetcher } from "./profile.fetcher";

const fixture = readFileSync(join(__dirname, "__fixtures__", "profile.html"), "utf8");

describe("ProfileFetcher", () => {
  it("reads both poster markups, dedupes and caps at four favorites", async () => {
    const http = { get: jest.fn().mockResolvedValue({ status: 200, data: fixture }) };
    const fetcher = new ProfileFetcher(http as any);

    const favorites = await fetcher.fetchFavorites("demo");

    expect(favorites).toEqual([
      { letterboxdSlug: "heat-1995", posterAlt: "Heat (1995)" },
      { letterboxdSlug: "the-thing", posterAlt: "The Thing" },
      { letterboxdSlug: "alien", posterAlt: "Alien" },
      { letterboxdSlug: "aliens", posterAlt: "Aliens" },
    ]);
  });

  it("returns nothing for an unknown user", async () => {
    const http = { get: jest.fn().mockResolvedValue({ status: 404, data: "" }) };
    await expect(new ProfileFetcher(http as any).fetchFavorites("ghost")).resolves.toEqual([]);
  });
});
