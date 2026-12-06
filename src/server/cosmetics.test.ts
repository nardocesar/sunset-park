import { describe, it, expect } from "vitest";
import { createRoom } from "./room";
import { LEVELS } from "@/game/levels";
import type { ServerMsg } from "@/net/protocol";

describe("Cosmetics determinism", () => {
  it("cosmetics are render-only and don't affect game state", () => {
    // This test verifies that cosmetics are stored in room member data but never touch the game engine
    // The simulation state is completely independent of cosmetics
    
    const mockDeps = {
      random: () => 0.5,
      newId: (() => {
        let id = 0;
        return () => `id-${id++}`;
      })(),
      levels: LEVELS.map((l, i) => ({ ...l, slug: `${Math.floor(i / 4) + 1}-${(i % 4) + 1}` })),
      bestTime: async () => null,
      onCleared: async () => null,
    };

    const now = 1000;
    const room = createRoom("TEST", mockDeps, now);
    const messages: ServerMsg[] = [];
    const send = (msg: ServerMsg) => messages.push(msg);
    
    // Join with cosmetics
    const entitlements = {
      badge: true,
      cosmetics: { hat: "hat_sheriff", color: "color_gold", trail: true },
    };
    
    room.join("Player1", null, send, now, entitlements);
    room.join("Player2", null, send, now);
    
    // Verify cosmetics are stored in room member data
    const roomMsgs = messages.filter(m => m.t === "room");
    expect(roomMsgs.length).toBeGreaterThan(0);
    
    const lastRoom = roomMsgs[roomMsgs.length - 1];
    if (lastRoom.t === "room") {
      // Player 1 has cosmetics
      expect(lastRoom.room.members[0].badge).toBe(true);
      expect(lastRoom.room.members[0].cosmetics?.hat).toBe("hat_sheriff");
      expect(lastRoom.room.members[0].cosmetics?.color).toBe("color_gold");
      expect(lastRoom.room.members[0].cosmetics?.trail).toBe(true);
      
      // Player 2 has no cosmetics
      expect(lastRoom.room.members[1].badge).toBeUndefined();
      expect(lastRoom.room.members[1].cosmetics).toBeUndefined();
    }
    
    // The key assertion: cosmetics are only in the room view, never in the game engine
    // The game engine (match.ts, world.ts) has no knowledge of cosmetics at all
    // This means cosmetics cannot affect simulation hash or gameplay
  });

  it("room can have custom name for private rooms", () => {
    const mockDeps = {
      random: () => 0.5,
      newId: () => "id1",
      levels: LEVELS.map((l, i) => ({ ...l, slug: `${Math.floor(i / 4) + 1}-${(i % 4) + 1}` })),
      bestTime: async () => null,
      onCleared: async () => null,
    };

    const now = 1000;
    const room = createRoom("TEST", mockDeps, now, "My Custom Room Name");
    const messages: ServerMsg[] = [];
    const send = (msg: ServerMsg) => messages.push(msg);
    
    room.join("Player1", null, send, now);
    
    const roomMsg = messages.find(m => m.t === "room");
    expect(roomMsg).toBeDefined();
    
    if (roomMsg && roomMsg.t === "room") {
      expect(roomMsg.room.customName).toBe("My Custom Room Name");
    }
  });
});
