import { describe, it, expect } from "vitest";
import { trackClientEvent } from "@/lib/trackClientEvent";

describe("PageViewTracker", () => {
  it("component exports and can be imported", async () => {
    // Import the component to verify it exports correctly
    const module = await import("./PageViewTracker");
    expect(module.PageViewTracker).toBeDefined();
    expect(typeof module.PageViewTracker).toBe("function");
  });

  it("trackClientEvent function is available", () => {
    expect(trackClientEvent).toBeDefined();
    expect(typeof trackClientEvent).toBe("function");
  });
});
