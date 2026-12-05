import { watchProvidersConfig } from "../config/watch-providers.config";
import { WatchProvidersService } from "./watch-providers.service";

const provider = (id: number, name: string, priority: number) => ({
  provider_id: id,
  provider_name: name,
  logo_path: `/${id}.png`,
  display_priority: priority,
});

const tmdbBody = {
  results: {
    BR: {
      link: "https://www.themoviedb.org/movie/157336/watch?locale=BR",
      flatrate: [
        provider(1899, "HBO Max", 10),
        provider(119, "Amazon Prime Video", 3),
        provider(1825, "HBO Max Amazon Channel", 49),
        provider(2100, "Amazon Prime Video with Ads", 79),
      ],
      rent: [provider(2, "Apple TV Store", 11)],
    },
    US: { flatrate: [provider(8, "Netflix", 1)] },
  },
};

function serviceWith(env: Record<string, string | undefined>) {
  return new WatchProvidersService({ get: (key: string) => env[key] } as any);
}

describe("WatchProvidersService", () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true, json: async () => tmdbBody });
    global.fetch = fetchMock as any;
  });

  it("returns the region's services by priority without add-on channels or ad tiers", async () => {
    const service = serviceWith({ TMDB_API_KEY: "key" });

    const result = await service.getForMovie("157336");

    expect(result).toEqual({
      link: tmdbBody.results.BR.link,
      stream: [
        { id: 119, name: "Amazon Prime Video", logoPath: "/119.png" },
        { id: 1899, name: "HBO Max", logoPath: "/1899.png" },
      ],
      rent: [{ id: 2, name: "Apple TV Store", logoPath: "/2.png" }],
      buy: [],
    });
    expect(service.region).toBe(watchProvidersConfig.DEFAULT_REGION);
  });

  it("uses WATCH_REGION when set", async () => {
    const result = await serviceWith({ TMDB_API_KEY: "key", WATCH_REGION: "US" }).getForMovie("1");
    expect(result?.stream.map((p) => p.name)).toEqual(["Netflix"]);
  });

  it("returns empty lists when the film isn't available in the region", async () => {
    const result = await serviceWith({ TMDB_API_KEY: "key", WATCH_REGION: "JP" }).getForMovie("1");
    expect(result).toEqual({ link: null, stream: [], rent: [], buy: [] });
  });

  it("caches lookups", async () => {
    const service = serviceWith({ TMDB_API_KEY: "key" });
    await service.getForMovie("1");
    await service.getForMovie("1");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns null instead of throwing when TMDB fails", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 503 });
    const providers = await serviceWith({ TMDB_API_KEY: "key" }).getForMovies(["1", "2"]);
    expect([...providers.entries()]).toEqual([
      ["1", null],
      ["2", null],
    ]);
  });

  it("skips the call without an API key", async () => {
    await expect(serviceWith({}).getForMovie("1")).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
