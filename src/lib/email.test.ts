import { describe, expect, it } from "vitest";
import { inboxKey } from "./email";

describe("inboxKey", () => {
  it("variações que caem na mesma caixa dividem o limite", () => {
    expect(inboxKey("ana+1@x.com")).toBe("ana@x.com");
    expect(inboxKey("a.n.a+spam@gmail.com")).toBe("ana@gmail.com");
    expect(inboxKey("ana@googlemail.com")).toBe("ana@gmail.com");
    expect(inboxKey("a.na@x.com")).toBe("a.na@x.com"); // fora do Gmail o ponto conta
  });
});
