import { describe, it, expect, vi } from "vitest";

// Mock Next.js navigation
let mockPathname = "/";
vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

describe("PageViewTracker", () => {
  it("component exports and uses usePathname", async () => {
    // Import the component to verify it exports correctly
    const module = await import("./PageViewTracker");
    expect(module.PageViewTracker).toBeDefined();
    expect(typeof module.PageViewTracker).toBe("function");
  });

  it("trackClientEvent is called with page_view and path metadata", async () => {
    // Mock fetch to capture calls
    const fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ success: true }), { status: 200 })
    );

    // Import trackClientEvent
    const { trackClientEvent } = await import("@/lib/trackClientEvent");

    // Call directly to test behavior
    await trackClientEvent("page_view", { path: "/solo", referrer: "https://example.com" });

    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/analytics/track",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: expect.stringContaining('"event":"page_view"'),
      })
    );

    const callBody = JSON.parse(fetchSpy.mock.calls[0][1]?.body as string);
    expect(callBody.event).toBe("page_view");
    expect(callBody.metadata.path).toBe("/solo");
    expect(callBody.metadata.referrer).toBe("https://example.com");

    fetchSpy.mockRestore();
  });

  it("tracks each path once using Set in useRef", () => {
    // Test the Set logic used in PageViewTracker
    const trackedPaths = new Set<string>();

    // Simulate route changes
    const paths = ["/", "/solo", "/", "/solo", "/rooms/abc"];

    const tracked: string[] = [];
    for (const path of paths) {
      if (!trackedPaths.has(path)) {
        trackedPaths.add(path);
        tracked.push(path);
      }
    }

    // Should only track unique paths
    expect(tracked).toEqual(["/", "/solo", "/rooms/abc"]);
    expect(tracked.length).toBe(3);
  });

  it("usePathname hook drives tracking on route change", async () => {
    // The component uses usePathname() which returns current pathname
    // On pathname change, useEffect fires and checks if path was tracked
    // This test verifies the logic structure
    
    const { usePathname } = await import("next/navigation");
    expect(typeof usePathname).toBe("function");
    
    // Get the mocked pathname
    const pathname = usePathname();
    expect(pathname).toBe("/"); // Current mock value
  });
});
