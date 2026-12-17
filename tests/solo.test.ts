import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, play, view } from "../src/hex.js";
import { botStep } from "../src/solo.js";
test("solo moves through the same engine and returns control", () => {
  let s = fresh();
  s = play(s, 1, "end", 0);
  const p = s.units[5].pos;
  for (let i = 0; i < 30 && view(s, 1).turn === 2; i++) s = botStep(s);
  assert.notEqual(p, s.units[5].pos);
  assert.equal(view(s, 1).turn, 1);
});
test("either side can practise against a bot until the altar is won", () => {
  for (const side of [1, 2]) {
    let s = fresh();
    for (let n = 0; n < 1000 && !s.winner; n++) {
      const before = s.version;
      s = view(s, side).turn === side ? play(s, side, "end", 0) : botStep(s);
      assert.equal(s.version, before + 1);
    }
    assert.equal(s.winner, 3 - side);
    assert.equal(s.score[2 - side], 12);
  }
});
