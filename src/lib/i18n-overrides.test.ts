import { describe, expect, it } from "vitest";
import { countPendingChanges, isPendingKey } from "./i18n-overrides";

describe("copy pending diff", () => {
  it("counts keys that differ between draft and published", () => {
    expect(
      countPendingChanges(
        { title: "New title", subtitle: "Same" },
        { title: "Old title", subtitle: "Same", extra: "Only live" },
      ),
    ).toBe(2);
  });

  it("flags a path as pending when values differ", () => {
    expect(isPendingKey("title", { title: "A" }, { title: "B" })).toBe(true);
    expect(isPendingKey("title", { title: "A" }, { title: "A" })).toBe(false);
    expect(isPendingKey("missing", {}, { missing: "Live only" })).toBe(true);
  });
});
