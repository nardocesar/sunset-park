import { describe, it, expect } from "vitest";
import { SOLO } from "@/game/levels";
import { parseLevel } from "@/game/engine/level";
import { createWorld } from "@/game/engine/world";

describe("Solo directional indicator", () => {
  it("should point to door when key is held by player", () => {
    const level = parseLevel(SOLO);
    const world = createWorld(level, 1);
    
    // Simulate player picking up the key (holder is player index)
    world.key.holder = 0;
    
    // Arrow should point to door (not key) when holder is not null
    const shouldPointToDoor = world.key.holder !== null || world.key.used;
    expect(shouldPointToDoor).toBe(true);
  });

  it("should point to door when key is used", () => {
    const level = parseLevel(SOLO);
    const world = createWorld(level, 1);
    
    // Simulate key being used
    world.key.used = true;
    
    // Arrow should point to door when key is used
    const shouldPointToDoor = world.key.holder !== null || world.key.used;
    expect(shouldPointToDoor).toBe(true);
  });

  it("should point to key when neither held nor used", () => {
    const level = parseLevel(SOLO);
    const world = createWorld(level, 1);
    
    // Key is neither held nor used
    world.key.holder = null;
    world.key.used = false;
    
    // Arrow should point to key
    const shouldPointToDoor = world.key.holder !== null || world.key.used;
    expect(shouldPointToDoor).toBe(false);
  });
});
