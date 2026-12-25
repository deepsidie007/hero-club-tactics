import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, play, view, roster } from "../src/hex.js";
import { map } from "../src/catalog.js";
import { botStep } from "../src/solo.js";
const pos = (q: number, r: number) =>
  map.tiles.findIndex((t) => t.q === q && t.r === r);
function board(id: number) {
  const s = fresh();
  for (const u of s.units) u.pos = -1;
  const a = s.units[id];
  a.pos = pos(0, 0);
  a.ap = 8;
  a.moves = 3;
  s.order = [id];
  return s;
}
test("old saves preserve round and HP; scout lasts two rounds and blocks recast", () => {
  const s: any = fresh();
  delete s.holes;
  delete s.scan;
  for (const u of s.units) delete u.cd;
  s.units[2].hp = 51;
  const r = play(s, 1, "skill", pos(-1, 0));
  assert.equal(view(r, 1).scan.length, 7);
  assert.equal(view(r, 2).scan.length, 0);
  assert.equal(r.units[2].hp, 51);
  assert.equal(r.units[2].ap, roster[2].ap-2);
  assert.throws(() => play(r, 1, "skill", pos(-1, 0)));
  r.round += 2;
  assert.equal(view(r, 1).scan.length, 0);
});
test("taunt only affects selected enemies and forbids hitting another unit", () => {
  const s = board(0);
  s.units[5].pos = pos(1, 0);
  s.units[7].pos = pos(1, 1);
  s.order.push(5);
  const t = play(play(s, 1, "skill", 1 << 5), 1, "end", 0);
  assert.throws(() => play(t, 2, "attack", pos(1, 1)));
  assert.throws(() => play(t, 2, "move", pos(2, 0)));
  assert.ok(play(t, 2, "attack", pos(0, 0)).units[0].hp < 75);
});
test("soul shot shares quota and slows", () => {
  const s = board(1);
  s.units[7].pos = pos(2, 0);
  const t = play(s, 2, "skill", pos(2, 0));
  assert.equal(t.units[7].slow, 2);
  assert.ok(t.units[7].hp < 80);
  assert.throws(() => play(t, 2, "attack", pos(2, 0)));
});
test("gravity stops adjacent, repulsion pushes two, shared cooldown", () => {
  const s = board(3);
  s.units[0].pos = pos(3, 0);
  const t = play(s, 2, "skill", pos(3, 0));
  assert.equal(t.units[0].pos, pos(1, 0));
  assert.throws(() => play(t, 2, "push", 0));
  s.units[0].pos = pos(1, 0);
  assert.equal(play(s, 2, "push", 0).units[0].pos, pos(3, 0));
});
test("tunnels build, enter, exit, and eject when destroyed", () => {
  const s = board(4);
  s.units[5].pos = pos(2, 0);
  let t = play(s, 1, "skill", pos(1, 0));
  assert.throws(() => play(t, 1, "enterHole", pos(1, 0)));
  t = play(t, 1, "end", 0);
  while (t.order[0] !== 4) t = play(t, t.units[t.order[0]].side, "end", 0);
  assert.ok(t.holes[0].done);
  t.order = [4, 5];
  t.units[4].ap = 8;
  t = play(t, 1, "enterHole", pos(1, 0));
  assert.ok(!view(t, 2).units.some((u) => u.id === 4));
  assert.equal(play(t, 1, "exitHole", pos(0, 0)).units[4].under, 0);
  t = play(t, 1, "end", 0);
  t.holes[0].hp = 1;
  t = play(t, 2, "attack", pos(1, 0));
  assert.equal(t.holes.length, 0);
  assert.equal(t.units[4].under, 0);
});
test("rage extends once on lethal attack", () => {
  const s = board(5);
  s.units[2].pos = pos(1, 0);
  s.units[2].hp = 1;
  const t = play(play(s, 2, "skill", -1), 2, "attack", pos(1, 0));
  assert.equal(t.units[5].rage, 3);
  assert.equal(t.units[5].ap, 4);
});
test("drain heals self and an adjacent ally, spending one attack", () => {
  const s = board(6);
  s.units[6].hp = 80;
  s.units[3].pos = pos(-1, 0);
  s.units[3].hp = 30;
  s.units[2].pos = pos(1, 0);
  const t = play(s, 2, "skill", pos(1, 0));
  assert.equal(t.units[6].hp, 86);
  assert.equal(t.units[3].hp, 36);
  assert.throws(() => play(t, 2, "attack", pos(1, 0)));
});
test("tide healing ticks on target actions only", () => {
  const s = board(7);
  s.units[7].hp = 40;
  let t = play(s, 1, "skill", pos(0, 0));
  assert.equal(t.units[7].hp, 40);
  for (const hp of [45, 50, 50]) {
    t.order = [7, 7];
    t = play(t, 1, "end", 0);
    assert.equal(t.units[7].hp, hp);
  }
  assert.equal(t.units[7].cd, 0);
});
test("two bots can use the core engine across rounds without losing a turn", () => {
  let s = fresh();
  for (let i = 0; i < 500 && !s.winner; i++) {
    const t = botStep(s);
    assert.equal(t.version, s.version + 1);
    assert.ok(t.units.every((u) => u.hp >= 0 && u.hp <= roster[u.id].hp));
    s = t;
  }
  assert.ok(s.round >= 5);
});

