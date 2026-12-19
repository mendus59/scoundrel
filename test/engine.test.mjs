import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, buildDeck } from '../js/engine.js';

const c = (suit, rank) => buildDeck().find((x) => x.id === `${suit}${rank}`);
const make = (ids) => new Game({ deck: ids.map(([s, r]) => c(s, r)) });

test('deck has 44 cards with no red faces or aces', () => {
  const d = buildDeck();
  assert.equal(d.length, 44);
  assert.equal(d.filter((x) => x.type === 'monster').length, 26);
  assert.equal(d.filter((x) => x.type === 'weapon').length, 9);
  assert.equal(d.filter((x) => x.type === 'potion').length, 9);
});

test('weapon reduces damage and degrades', () => {
  const g = make([['D', 5], ['S', 12], ['S', 6], ['S', 7], ['C', 2], ['C', 3], ['C', 4], ['C', 5]]);
  g.startTurn();
  g.play(0); // equip 5
  let r = g.play(1, 'weapon'); // queen: 12-5 = 7
  assert.equal(r.damage, 7);
  assert.equal(g.health, 13);
  r = g.play(2, 'weapon'); // 6 <= 12, 1 dmg
  assert.equal(r.damage, 1);
  assert.ok(r.turnComplete);
  // room now has S7 left plus C2,C3,C4
  assert.equal(g.canUseWeaponOn(c('S', 7)), false);
  assert.equal(g.canUseWeaponOn(c('C', 5)), true);
  r = g.play(3, 'weapon'); // S7 not allowed -> barehanded
  assert.equal(r.mode, 'barehanded');
  assert.equal(r.damage, 7);
});

test('only one potion per turn, capped at 20', () => {
  const g = make([['C', 10], ['H', 5], ['H', 4], ['C', 2], ['C', 3]]);
  g.startTurn();
  g.play(0); // -10
  let r = g.play(1);
  assert.equal(r.heal, 5);
  r = g.play(2);
  assert.ok(r.wasted);
  assert.equal(g.health, 15);
});

test('cannot avoid twice in a row', () => {
  const g = make([['C', 2], ['C', 3], ['C', 4], ['C', 5], ['C', 6], ['C', 7], ['C', 8], ['C', 9]]);
  g.startTurn();
  assert.ok(g.canAvoid());
  g.avoid();
  assert.equal(g.canAvoid(), false);
  assert.deepEqual(g.roomCards().map((x) => x.value), [6, 7, 8, 9]);
});

test('death score subtracts remaining monsters', () => {
  const g = make([['S', 14], ['S', 13], ['C', 2], ['C', 3], ['C', 4]]);
  g.startTurn();
  g.play(0); // 20-14 = 6
  const r = g.play(1); // dead
  assert.ok(r.gameOver);
  assert.equal(g.won, false);
  assert.equal(g.score(), 0 - (2 + 3 + 4));
});

test('win with full health and last potion adds potion', () => {
  const g = make([['D', 2], ['H', 3]]);
  g.startTurn();
  g.play(0);
  const r = g.play(1);
  assert.ok(r.gameOver && g.won);
  assert.equal(g.score(), 23);
});

test('random full games always terminate', () => {
  for (let i = 0; i < 300; i++) {
    const g = new Game();
    g.startTurn();
    let guard = 0;
    while (!g.over && guard++ < 500) {
      if (g.canAvoid() && Math.random() < 0.2) { g.avoid(); continue; }
      const slots = g.room.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
      g.play(slots[Math.floor(Math.random() * slots.length)], Math.random() < 0.5 ? 'weapon' : 'barehanded');
    }
    assert.ok(g.over);
    if (g.won) assert.equal(g.dungeon.length + g.roomCards().length, 0);
  }
});

test('undo restores state within a room', () => {
  const g = make([['D', 5], ['S', 9], ['H', 4], ['C', 2], ['C', 3], ['C', 4], ['C', 5]]);
  g.startTurn();
  g.play(0);
  g.play(1, 'weapon');
  assert.equal(g.health, 16);
  assert.ok(g.canUndo());
  g.undo();
  assert.equal(g.health, 20);
  assert.equal(g.weapon.slain.length, 0);
  assert.equal(g.room[1].id, 'S9');
  g.undo();
  assert.equal(g.weapon, null);
  assert.equal(g.chosenThisTurn, 0);
  assert.equal(g.canUndo(), false);
});

test('undo is cleared once a new room is dealt or a room is fled', () => {
  const g = make([['C', 2], ['C', 3], ['C', 4], ['C', 5], ['C', 6], ['C', 7], ['C', 8], ['C', 9]]);
  g.startTurn();
  g.play(0); g.play(1);
  assert.ok(g.canUndo());
  g.play(2); // turn complete, new cards dealt
  assert.equal(g.canUndo(), false);
  const h = make([['C', 2], ['C', 3], ['C', 4], ['C', 5], ['C', 6], ['C', 7], ['C', 8], ['C', 9]]);
  h.startTurn();
  h.avoid();
  assert.equal(h.canUndo(), false);
});

test('undo works after dying mid-room', () => {
  const g = make([['S', 14], ['S', 13], ['C', 2], ['C', 3], ['C', 4]]);
  g.startTurn();
  g.play(0);
  g.play(1);
  assert.ok(g.over && !g.won && g.canUndo());
  g.undo();
  assert.equal(g.over, false);
  assert.equal(g.health, 6);
});
