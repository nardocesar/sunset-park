import { describe, it, expect } from "vitest";
import { combineInput } from "./input";

describe("combineInput", () => {
  it("ORs keyboard and touch inputs correctly", () => {
    const keyboard = { left: false, right: true, jump: false, down: false };
    const touch = { left: true, right: false, jump: false };
    
    const result = combineInput(keyboard, touch);
    
    expect(result.left).toBe(true);  // touch is true
    expect(result.right).toBe(true); // keyboard is true
    expect(result.jump).toBe(false); // both false
    expect(result.down).toBe(false); // keyboard only
  });

  it("preserves down from keyboard input", () => {
    const keyboard = { left: false, right: false, jump: false, down: true };
    const touch = { left: false, right: false, jump: false };
    
    const result = combineInput(keyboard, touch);
    
    expect(result.down).toBe(true);
  });
});
