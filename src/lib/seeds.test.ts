import { describe, expect, it } from "vitest";
import { parseSeeds, seedsParam } from "./seeds";

describe("parseSeeds", () => {
  it("accepts three distinct numeric ids", () => {
    expect(parseSeeds("138546809,3135556,1109731")).toEqual([138546809, 3135556, 1109731]);
  });

  it("tolerates spaces", () => {
    expect(parseSeeds("1, 2 ,3")).toEqual([1, 2, 3]);
  });

  it.each([undefined, "", "1,2", "1,2,3,4", "1,2,abc", "1,1,2", "-1,2,3", ["1,2,3"]])("rejects %j", (value) => {
    expect(parseSeeds(value)).toBeNull();
  });

  it("round-trips with seedsParam", () => {
    expect(parseSeeds(seedsParam([4, 5, 6]))).toEqual([4, 5, 6]);
  });
});
