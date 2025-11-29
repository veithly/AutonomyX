import { GET as health } from "../app/api/healthz/route";
import { describe, expect, it } from "vitest";

describe("api/healthz", () => {
  it("returns ok", async () => {
    const res = await health();
    const json = await res.json();
    expect(json.status).toBe("ok");
  });
});
