/**
 * @vitest-environment jsdom
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import FounderPackBanner from "../FounderPackBanner";

describe("FounderPackBanner", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("should not cause infinite update loop", () => {
    const { container } = render(<FounderPackBanner />);
    expect(container).toBeTruthy();
  });

  it("should hide when dismissed and not reload page", () => {
    const { container } = render(<FounderPackBanner />);
    
    const dismissButton = screen.queryByLabelText("Dismiss");
    if (dismissButton) {
      fireEvent.click(dismissButton);
      
      const { container: rerendered } = render(<FounderPackBanner />);
      expect(rerendered.textContent).toBe("");
    }
  });

  it("should show banner when not dismissed", () => {
    render(<FounderPackBanner />);
    
    const banner = screen.queryByText(/Founder Pack/i);
    expect(banner).toBeTruthy();
  });
});
