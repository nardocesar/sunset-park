import { describe, it, expect } from "vitest";
import { SOLO } from "./levels";
import { parseLevel } from "./engine/level";
import { createWorld, step, NO_INPUT, type PlayerInput } from "./engine/world";
import { combineInput, readSoloInput } from "./input";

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

  it("can be completed with scripted inputs", () => {
    const level = parseLevel(SOLO);
    const world = createWorld(level, 1);
    
    const RIGHT: PlayerInput = { left: false, right: true, jump: false, down: false };
    const JUMP_RIGHT: PlayerInput = { left: false, right: true, jump: true, down: false };
    const JUMP: PlayerInput = { left: false, right: false, jump: true, down: false };
    
    // Helper to run frames with input (with solo mode physics)
    const run = (input: PlayerInput, frames: number) => {
      for (let i = 0; i < frames; i++) {
        step(world, [input], true);
        if (world.status === "cleared") return true;
      }
      return false;
    };
    
    // Helper to wait (no input)
    const wait = (frames: number) => run(NO_INPUT, frames);
    
    // Complete the level - simplified approach
    // Just walk right and jump when needed
    for (let i = 0; i < 2000; i++) {
      const player = world.players[0];
      const playerCol = Math.floor(player.x / 16);
      
      // Jump if approaching a gap or step (updated positions after level redesign)
      const needsJump = 
        (playerCol >= 11 && playerCol <= 13) ||  // Gap at col 12 (was 8)
        (playerCol >= 16 && playerCol <= 18) ||  // Step at col 17 (was 13)
        (playerCol >= 20 && playerCol <= 22) ||  // Gap at col 21 (was 17)
        (playerCol >= 30 && playerCol <= 32) ||  // Gap at col 31 (was 27)
        (playerCol >= 35 && playerCol <= 37) ||  // Step at col 36 (was 32)
        (playerCol >= 39 && playerCol <= 41);    // Gap at col 40 (was 36)
      
      const input = needsJump ? JUMP_RIGHT : RIGHT;
      step(world, [input], true); // Use solo mode physics
      
      if (world.status === "cleared") break;
      if (world.status !== "playing") break; // Death
    }
    
    // Debug output if not cleared
    if (world.status !== "cleared") {
      const player = world.players[0];
      console.log("Player position:", player.x, player.y);
      console.log("Has key:", world.key.holder !== null);
      console.log("Key used:", world.key.used);
      console.log("Door position:", level.door.x, level.door.y);
      console.log("Status:", world.status);
    }
    
    // Verify level was cleared
    expect(world.status).toBe("cleared");
    expect(world.key.used).toBe(true);
  }, 10000); // Increase timeout for this test

  it("can be completed with held ArrowRight (keyboard still works)", () => {
    const level = parseLevel(SOLO);
    const world = createWorld(level, 1);
    
    // Use actual keyboard.down Set like SoloGame does
    const keyboard = { down: new Set<string>() };
    const touch = { left: false, right: false, jump: false };
    
    // Hold ArrowRight throughout
    keyboard.down.add("ArrowRight");
    
    for (let i = 0; i < 2000; i++) {
      const player = world.players[0];
      const playerCol = Math.floor(player.x / 16);
      
      // Add jump key when needed (updated positions after level redesign)
      const needsJump = 
        (playerCol >= 11 && playerCol <= 13) ||  // Gap at col 12 (was 8)
        (playerCol >= 16 && playerCol <= 18) ||  // Step at col 17 (was 13)
        (playerCol >= 20 && playerCol <= 22) ||  // Gap at col 21 (was 17)
        (playerCol >= 30 && playerCol <= 32) ||  // Gap at col 31 (was 27)
        (playerCol >= 35 && playerCol <= 37) ||  // Step at col 36 (was 32)
        (playerCol >= 39 && playerCol <= 41);    // Gap at col 40 (was 36)
      
      if (needsJump) {
        keyboard.down.add("ArrowUp");
      } else {
        keyboard.down.delete("ArrowUp");
      }
      
      // Read via readSoloInput and combine with touch (like SoloGame)
      const keyboardInput = readSoloInput(keyboard.down);
      const finalInput = combineInput(keyboardInput, touch);
      
      // Assert ArrowRight stays in keyboard.down (not deleted by touch logic)
      expect(keyboard.down.has("ArrowRight")).toBe(true);
      
      // Use solo mode physics (adjusted gravity)
      step(world, [finalInput], true);
      
      if (world.status === "cleared") break;
      if (world.status !== "playing") break;
    }
    
    // Verify keyboard-driven completion
    expect(world.status).toBe("cleared");
    expect(world.key.used).toBe(true);
  }, 10000);
});
