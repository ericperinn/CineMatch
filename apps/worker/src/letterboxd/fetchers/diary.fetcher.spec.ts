import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DiaryFetcher } from "./diary.fetcher";

const fixture = readFileSync(join(__dirname, "__fixtures__", "diary.rss.xml"), "utf8");
const httpReturning = (status: number, data = "") => ({ get: jest.fn().mockResolvedValue({ status, data }) });

describe("DiaryFetcher", () => {
  it("parses rated and unrated entries and skips items without a TMDB id", async () => {
    const fetcher = new DiaryFetcher(httpReturning(200, fixture) as any);

    const entries = await fetcher.fetch("demo");

    expect(entries).toEqual([
      {
        tmdbId: "949",
        letterboxdSlug: "heat-1995",
        title: "Heat",
        ratingInt: 9,
        watchedAt: new Date("2025-11-01"),
      },
      {
        tmdbId: "346648",
        letterboxdSlug: "paddington-2",
        title: "Paddington 2",
        ratingInt: null,
        watchedAt: new Date("2025-10-31"),
      },
    ]);
  });

  it("respects the limit", async () => {
    const fetcher = new DiaryFetcher(httpReturning(200, fixture) as any);
    await expect(fetcher.fetch("demo", 1)).resolves.toHaveLength(1);
  });

  it("returns nothing for an unknown user", async () => {
    const fetcher = new DiaryFetcher(httpReturning(404) as any);
    await expect(fetcher.fetch("ghost")).resolves.toEqual([]);
  });

  it("throws on other HTTP errors so the job retries", async () => {
    const fetcher = new DiaryFetcher(httpReturning(503) as any);
    await expect(fetcher.fetch("demo")).rejects.toThrow("503");
  });
});
