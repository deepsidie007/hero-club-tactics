import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, play, view, distance, ray } from "../src/hex.js";
import { map, equipment } from "../src/catalog.js";
import { damage, heroes } from "../src/rules.js";
const pos = (q: number, r: number) =>
  map.tiles.findIndex((t) => t.q === q && t.r === r);
test("catalog and axial geometry", () => {
  assert.equal(heroes.length, 12);
  assert.equal(equipment.length, 73);
  assert.equal(map.tiles.length, 127);
  assert.equal(distance(pos(-4, 0), pos(0, 0)), 4);
  assert.deepEqual(ray(pos(0, 0), pos(2, 0)), [pos(1, 0)]);
  assert.equal(damage(8, 75, 75, 10, 0.5, 2, 2), 12);
});
test("private turns, blocked water and no mutation", () => {
  const s = fresh();
  assert.equal(view(s, 2).actor, null);
  assert.throws(() => play(s, 2, "end", 0));
  assert.throws(() => play(s, 1, "move", pos(6, 0)));
  assert.equal(play(s, 1, "move", pos(0, 0)).units[2].pos,pos(0,0));
  const t = play(s, 1, "move", pos(-3, 0));
  assert.throws(() => play(t, 1, "move", pos(-2, -1)));
  assert.equal(s.units[2].ap, 9);
  assert.equal(t.units[2].ap, 8);
  assert.equal(play(t, 1, "end", 0).order[0], 5);
});
test("retired guard, handoff, protection", () => {
  const s = fresh();
  const t = play(s, 1, "swap", 4);
  assert.equal(t.units[4].ready, 2);
  assert.equal(t.units[2].pos, -1);
  assert.equal(t.units[4].protection, true);
  assert.ok(!t.order.includes(4));
  assert.equal(t.units[5].ap, 5);
  assert.throws(() => play(t, 2, "guard", 0), /主动防御已取消/);
});
test("attack quota, counter, opportunity and independent charges", () => {
  const s = fresh();
  s.units[2].pos = pos(0, 0);
  s.units[5].pos = pos(1, 0);
  const t = play(s, 1, "attack", s.units[5].pos);
  assert.ok(t.units[2].hp < 75 && t.units[5].counter);
  assert.throws(() => play(t, 1, "attack", s.units[5].pos));
  const v = play(t, 1, "move", pos(-1, 0));
  assert.ok(v.units[2].hp < t.units[2].hp);
});
test("12 points ends play, remaining AP does not carry", () => {
  const s = fresh();
  s.score = [11, 0];
  s.units[2].pos = pos(0, 0);
  s.order = [2];
  const t = play(s, 1, "end", 0);
  assert.equal(t.winner, 1);
  assert.throws(() => play(t, 1, "end", 0));
});
test("mountain blocks shots, spawn prevents attacks", () => {
  const s = fresh();
  s.units[5].pos = pos(-4, 1);
  assert.throws(() => play(s, 1, "attack", s.units[5].pos));
  s.units[2].pos = pos(-3, 1);
  s.units[5].pos = pos(-5, 1);
  assert.throws(() => play(s, 1, "attack", s.units[5].pos));
});
test("death frees slot and time advances to full revival", () => {
  let s = fresh();
  s.units[2].pos = pos(0, 0);
  s.units[5].pos = pos(1, 0);
  s.units[5].hp = 1;
  s = play(s, 1, "attack", s.units[5].pos);
  assert.equal(s.units[5].pos, -1);
  while (s.round < 4) s = play(s, s.units[s.order[0]].side, "end", 0);
  assert.equal(s.units[5].hp, 95);
  assert.equal(s.units[5].pos, -1);
  assert.ok(s.units[1].pos >= 0 && s.units[8].pos >= 0);
});


test("same opening strike deals full damage at one HP before the counter",(t)=>{
 t.mock.method(Math,"random",()=>0.5);
 const hit=(hp:number)=>{
  const s=fresh();
  s.units[2].hp=hp;
  s.units[2].pos=pos(0,0);
  s.units[5].pos=pos(1,0);
  return s.units[5].hp-play(s,1,"attack",s.units[5].pos).units[5].hp;
 };
 assert.ok(hit(75)>1);
 assert.equal(hit(1),hit(75));
});
