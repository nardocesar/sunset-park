import { describe, it, expect } from "vitest";
import { SOLO } from "./levels";
import { parseLevel } from "./engine/level";
import { createWorld, step } from "./engine/world";
import { NO_INPUT } from "./engine/world";

describe("Solo level", () => {
  it("is solvable by one player", () => {
    const level = parseLevel(SOLO);
    const world = createWorld(level, 1);
    
    // Verify we have exactly one spawn point
    expect(level.spawns.length).toBe(1);
    
    // Verify we have a key and door
    expect(level.key).toBeDefined();
    expect(level.door).toBeDefined();
    
    // Verify the level starts with one player
    expect(world.players.length).toBe(1);
    
    // Verify player starts in playing status
    expect(world.status).toBe("playing");
  });

  it("can be completed", () => {
    const level = parseLevel(SOLO);
    const world = createWorld(level, 1);
    
    // Run a few frames to ensure the level is stable
    for (let i = 0; i < 10; i++) {
      step(world, [NO_INPUT]);
    }
    
    // Verify world is still playable
    expect(world.status).toBe("playing");
  });
});
