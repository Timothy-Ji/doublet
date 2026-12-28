import { afterEach, expect, test, vi } from "vitest";
import { groupTokenUsage, latestPeriods, loadRecentRequests, loadTokenUsage, recordTokenUsage } from "./token-usage";

const used = { task: "write" as const, aiModel: "test-model", inputTokens: 100, outputTokens: 20 };

afterEach(() => {
  vi.unstubAllGlobals();
});

test("keeps the saved totals when old requests drop off the list", async () => {
  const savedTotal = { ...used, date: "2026-01-01", requests: 900 };
  const savedRequests = Array.from({ length: 200 }, (_, index) => ({ ...used, time: index }));
  let stored: object = { tokenUsage: [savedTotal], recentRequests: savedRequests };
  const local = { get: async () => structuredClone(stored), set: async (items: object) => void (stored = items) };
  vi.stubGlobal("chrome", { storage: { local } });

  const time = new Date(2026, 11, 27, 12).getTime();
  await recordTokenUsage({ ...used, time });

  expect(await loadTokenUsage()).toEqual([savedTotal, { ...used, date: "2026-12-27", requests: 1 }]);
  const recentTimes = (await loadRecentRequests()).map((request) => request.time);
  expect(recentTimes).toEqual([...savedRequests.slice(1).map((request) => request.time), time]);
});

test("counts Sunday in the week that started the Monday before, even across a year", () => {
  const onDates = ["2026-12-28", "2027-01-03", "2027-01-04"].map((date) => ({ ...used, date, requests: 1 }));
  expect(groupTokenUsage(onDates, "week")).toEqual([
    { ...used, date: "2026-12-28", requests: 2, inputTokens: 200, outputTokens: 40 },
    { ...used, date: "2027-01-04", requests: 1 },
  ]);
});

test("doesn't skip a short month when counting back from the 31st", () => {
  expect(latestPeriods("2027-03-31", "month", 4)).toEqual(["2026-12", "2027-01", "2027-02", "2027-03"]);
});
