import { describe, expect, it } from "vitest";
import { autoLineup, exchange, include, moveTo, withdraw } from "./lineup";

const start = autoLineup(["a", "b", "c", "d"], 3);

describe("lineup", () => {
  it("fills places in order and benches the rest", () => {
    expect(start).toEqual({ slots: ["a", "b", "c"], bench: ["d"] });
    expect(autoLineup(["a"], 3)).toEqual({ slots: ["a", null, null], bench: [] });
  });
  it("exchanges players on the field or with the bench", () => {
    expect(exchange(start, "a", "c").slots).toEqual(["c", "b", "a"]);
    expect(exchange(start, "d", "b")).toEqual({ slots: ["a", "d", "c"], bench: ["b"] });
  });
  it("covers a missing starter, then leaves a gap when the bench is empty", () => {
    const one = withdraw(start, "b");
    expect(one).toEqual({ slots: ["a", "d", "c"], bench: [] });
    const two = withdraw(one, "a");
    expect(two).toEqual({ slots: [null, "d", "c"], bench: [] });
    expect(moveTo(two, "c", 0).slots).toEqual(["c", "d", null]);
    expect(include(two, "b").slots).toEqual(["b", "d", "c"]);
    expect(include(start, "e").bench).toEqual(["d", "e"]);
  });
});
