// Scoundrel rules engine (Zach Gage & Kurt Bieg, v1.0, 2011).
// Pure game state with no DOM access, so it can be unit tested.

export const MAX_HEALTH = 20;
export const ROOM_SIZE = 4;

const RANK_LABELS = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
export const rankLabel = (rank) => RANK_LABELS[rank] || String(rank);

export const SUIT_SYMBOL = { S: '♠', C: '♣', D: '♦', H: '♥' };

export function cardType(suit) {
  if (suit === 'S' || suit === 'C') return 'monster';
  if (suit === 'D') return 'weapon';
  return 'potion';
}

// 44 cards: all clubs and spades (2-A), diamonds and hearts 2-10
// (no jokers, red face cards or red aces).
export function buildDeck() {
  const deck = [];
  for (const suit of ['S', 'C', 'D', 'H']) {
    const top = suit === 'S' || suit === 'C' ? 14 : 10;
    for (let rank = 2; rank <= top; rank++) {
      deck.push({ id: `${suit}${rank}`, suit, rank, value: rank, type: cardType(suit) });
    }
  }
  return deck;
}

export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class Game {
  constructor({ rng = Math.random, deck = null } = {}) {
    this.dungeon = deck ? deck.slice() : shuffle(buildDeck(), rng); // index 0 = top
    this.room = [null, null, null, null];
    this.discard = [];
    this.health = MAX_HEALTH;
    this.weapon = null; // { card, slain: [] }
    this.avoidedLast = false;
    this.potionUsedThisTurn = false;
    this.chosenThisTurn = 0;
    this.turn = 0;
    this.lastCard = null;
    this.over = false;
    this.won = false;
    // Snapshots for undo. Cleared whenever new information is revealed
    // (cards dealt from the dungeon, or a room fled).
    this.history = [];
  }

  snapshot() {
    return {
      dungeon: this.dungeon.slice(),
      room: this.room.slice(),
      discard: this.discard.slice(),
      health: this.health,
      weapon: this.weapon ? { card: this.weapon.card, slain: this.weapon.slain.slice() } : null,
      avoidedLast: this.avoidedLast,
      potionUsedThisTurn: this.potionUsedThisTurn,
      chosenThisTurn: this.chosenThisTurn,
      turn: this.turn,
      lastCard: this.lastCard,
      over: this.over,
      won: this.won,
    };
  }

  canUndo() {
    return this.history.length > 0 && !(this.over && this.won);
  }

  undo() {
    if (!this.canUndo()) return null;
    const s = this.history.pop();
    Object.assign(this, s, {
      dungeon: s.dungeon.slice(),
      room: s.room.slice(),
      discard: s.discard.slice(),
      weapon: s.weapon ? { card: s.weapon.card, slain: s.weapon.slain.slice() } : null,
    });
    return s;
  }

  roomCards() {
    return this.room.filter(Boolean);
  }

  // Flip cards off the top of the dungeon until the room holds 4 (or the dungeon runs out).
  // Returns [{ card, slot }] for each newly dealt card.
  startTurn() {
    this.turn++;
    this.chosenThisTurn = 0;
    this.potionUsedThisTurn = false;
    const dealt = [];
    for (let slot = 0; slot < ROOM_SIZE && this.dungeon.length; slot++) {
      if (!this.room[slot]) {
        const card = this.dungeon.shift();
        this.history = [];
        this.room[slot] = card;
        dealt.push({ card, slot });
      }
    }
    return dealt;
  }

  canAvoid() {
    return !this.over && !this.avoidedLast && this.chosenThisTurn === 0 &&
      this.roomCards().length === ROOM_SIZE;
  }

  // Scoop up the room and place it at the bottom of the dungeon.
  avoid() {
    if (!this.canAvoid()) return null;
    const scooped = this.roomCards();
    this.history = [];
    this.dungeon.push(...scooped);
    this.room = [null, null, null, null];
    this.avoidedLast = true;
    const dealt = this.startTurn();
    return { scooped, dealt };
  }

  // Once a weapon has slain a monster it may only be used on monsters
  // of lower or equal value than the last monster it slew.
  weaponLimit() {
    if (!this.weapon) return 0;
    const { slain } = this.weapon;
    return slain.length ? slain[slain.length - 1].value : Infinity;
  }

  canUseWeaponOn(card) {
    return !!this.weapon && card.type === 'monster' && card.value <= this.weaponLimit();
  }

  // Resolve the card in `slot`. mode: 'weapon' | 'barehanded' (monsters only).
  // Returns a result object describing what happened, for the UI to animate.
  play(slot, mode = 'auto') {
    const card = this.room[slot];
    if (this.over || !card) return null;
    this.history.push(this.snapshot());
    this.room[slot] = null;
    this.chosenThisTurn++;
    this.lastCard = card;
    const before = this.health;
    const result = { card, slot, type: card.type };

    if (card.type === 'weapon') {
      result.discarded = [];
      if (this.weapon) {
        result.discarded = [this.weapon.card, ...this.weapon.slain];
        this.discard.push(...result.discarded);
      }
      this.weapon = { card, slain: [] };
    } else if (card.type === 'potion') {
      if (this.potionUsedThisTurn) {
        result.wasted = true;
        result.heal = 0;
      } else {
        this.potionUsedThisTurn = true;
        this.health = Math.min(MAX_HEALTH, this.health + card.value);
        result.heal = this.health - before;
      }
      this.discard.push(card);
    } else {
      const useWeapon = mode === 'weapon' || (mode === 'auto' && this.canUseWeaponOn(card));
      if (useWeapon && this.canUseWeaponOn(card)) {
        result.mode = 'weapon';
        result.damage = Math.max(0, card.value - this.weapon.card.value);
        this.weapon.slain.push(card);
      } else {
        result.mode = 'barehanded';
        result.damage = card.value;
        this.discard.push(card);
      }
      this.health -= result.damage;
    }

    result.healthBefore = before;
    result.health = this.health;

    if (this.health <= 0) {
      this.health = 0;
      result.health = 0;
      this.over = true;
      this.won = false;
      result.gameOver = true;
      return result;
    }

    const remaining = this.roomCards().length;
    if (remaining === 0 && this.dungeon.length === 0) {
      this.over = true;
      this.won = true;
      result.gameOver = true;
    } else if (this.chosenThisTurn >= ROOM_SIZE - 1 || remaining === 0) {
      // Turn complete: the leftover card stays for the next room.
      result.turnComplete = true;
      this.avoidedLast = false;
      result.dealt = this.startTurn();
    }
    return result;
  }

  score() {
    if (!this.over) return this.health;
    if (this.won) {
      const lastPotion = this.lastCard && this.lastCard.type === 'potion';
      return this.health === MAX_HEALTH && lastPotion ? this.health + this.lastCard.value : this.health;
    }
    const left = [...this.dungeon, ...this.roomCards()]
      .filter((c) => c.type === 'monster')
      .reduce((sum, c) => sum + c.value, 0);
    return this.health - left;
  }
}
