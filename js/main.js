// Scoundrel UI: rendering, input and animation choreography.
import { Game, MAX_HEALTH, rankLabel } from './engine.js';
import { createCardEl, createBackEl, cardInfo } from './cards.js';
import * as audio from './audio.js';
import * as fx from './fx.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const ui = {
  scene: $('scene'),
  room: $('room'),
  slots: [...document.querySelectorAll('#room .slot')],
  dungeon: $('dungeon'),
  discard: $('discard'),
  dungeonCount: $('dungeon-count'),
  discardCount: $('discard-count'),
  weaponStack: $('weapon-stack'),
  weaponSlot: $('weapon-slot'),
  weaponInfo: $('weapon-info'),
  turnInfo: $('turn-info'),
  avoidBtn: $('btn-avoid'),
  avoidNote: $('avoid-note'),
  hpFill: $('hp-fill'),
  hpGhost: $('hp-ghost'),
  hpText: $('hp-text'),
  healthBar: $('health-bar'),
  portrait: $('portrait'),
  vignette: $('vignette'),
  roomNum: $('room-num'),
  best: $('best-score'),
  choice: $('choice'),
  choiceWeapon: $('choice-weapon'),
  choiceBare: $('choice-bare'),
  choiceWeaponDmg: $('choice-weapon-dmg'),
  choiceBareDmg: $('choice-bare-dmg'),
  titleOverlay: $('overlay-title'),
  endOverlay: $('overlay-end'),
  helpOverlay: $('overlay-help'),
  soundBtn: $('btn-sound'),
  fsBtn: $('btn-fullscreen'),
  newBtn: $('btn-new'),
  log: $('log'),
  undoBtn: $('btn-undo'),
  endUndoBtn: $('btn-end-undo'),
};

let game = null;
let busy = true;
let cardEls = new Map();
let choiceSlot = null;
let shownDiscard = 0;
let started = false;
let best = localStorage.getItem('scoundrel.best');
best = best === null ? null : Number(best);

// ---------------------------------------------------------------- helpers

function fly(el, parent, { duration = 560, arc = 0.22, rotate = 0, style = null } = {}) {
  const first = el.getBoundingClientRect();
  parent.appendChild(el);
  if (style) Object.assign(el.style, style);
  const last = el.getBoundingClientRect();
  const dx = first.left - last.left;
  const dy = first.top - last.top;
  const s = last.width ? first.width / last.width : 1;
  const lift = Math.hypot(dx, dy) * arc;
  el.classList.add('flying');
  const anim = el.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scale(${s})` },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - lift}px) scale(1.12) rotate(${rotate}deg)`, offset: 0.5 },
      { transform: 'none' },
    ],
    { duration, easing: 'cubic-bezier(.45,.05,.3,1)' },
  );
  return anim.finished.then(() => el.classList.remove('flying'));
}

function renderPile(pileEl, count) {
  const statics = [...pileEl.querySelectorAll('.card.static')];
  const want = Math.min(count, 10);
  while (statics.length > want) statics.pop().remove();
  while (statics.length < want) {
    const back = createBackEl();
    pileEl.prepend(back);
    statics.unshift(back);
  }
  statics.forEach((b, i) => {
    const offset = i * 0.8;
    b.style.transform = `translate(${-offset}px, ${-offset}px)`;
    b.querySelector('.card-shadow').style.opacity = i === 0 ? '1' : '0';
  });
  pileEl.classList.toggle('empty', count === 0);
  if (pileEl === ui.dungeon) ui.dungeonCount.textContent = count;
  else ui.discardCount.textContent = count;
}

function pileTopOffset(pileEl) {
  const n = pileEl.querySelectorAll('.card.static').length;
  const o = Math.max(0, n - 1) * 0.8;
  return { transform: `translate(${-o}px, ${-o}px)` };
}

function setHealth(value, healing = false) {
  const pct = `${(Math.max(0, value) / MAX_HEALTH) * 100}%`;
  ui.healthBar.classList.toggle('healing', healing);
  ui.hpFill.style.width = pct;
  ui.hpGhost.style.width = pct;
  ui.hpText.textContent = `${Math.max(0, value)} / ${MAX_HEALTH}`;
  ui.vignette.classList.toggle('low', value > 0 && value <= 5);
  if (healing) setTimeout(() => ui.healthBar.classList.remove('healing'), 900);
}

function restart(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

// ---------------------------------------------------------------- HUD

function log(html) {
  const li = document.createElement('li');
  li.innerHTML = html;
  ui.log.prepend(li);
  while (ui.log.children.length > 5) ui.log.lastChild.remove();
}

const dmgText = (d) => (d > 0 ? `<span class="bad">-${d}</span>` : '<span class="meh">no damage</span>');

function updateTurnInfo() {
  if (!game) return;
  ui.undoBtn.disabled = busy || !game.canUndo() || game.over;
  ui.undoBtn.title = game.canUndo() ? 'Undo your last move in this room (Z)' : 'Nothing to undo since you last learned something new';
  const chosen = Math.min(game.chosenThisTurn, 3);
  const pips = [0, 1, 2].map((i) => `<i class="pip ${i < chosen ? 'on' : ''}"></i>`).join('');
  const lastRoom = game.dungeon.length === 0;
  if (game.over) {
    ui.turnInfo.innerHTML = `<b>${game.won ? 'Dungeon cleared' : 'Run over'}</b>`;
    ui.avoidBtn.disabled = true;
    ui.avoidNote.textContent = '';
    return;
  }
  ui.turnInfo.innerHTML = `${lastRoom ? '<b>Final room</b>' : `Face <b>${3 - chosen}</b> more card${3 - chosen === 1 ? '' : 's'}`}
    <div class="pips">${pips}</div>
    ${game.potionUsedThisTurn ? '<div class="potion-used">Potion used this room</div>' : ''}`;
  const canAvoid = game.canAvoid() && !busy;
  ui.avoidBtn.disabled = !canAvoid;
  if (game.over) ui.avoidNote.textContent = '';
  else if (game.avoidedLast && game.chosenThisTurn === 0) ui.avoidNote.textContent = "You can't flee two rooms in a row.";
  else if (game.chosenThisTurn > 0) ui.avoidNote.textContent = 'No escape once you engage.';
  else if (game.roomCards().length < 4) ui.avoidNote.textContent = 'Nowhere left to run.';
  else ui.avoidNote.textContent = 'Send this room to the bottom of the dungeon.';
}

function updateWeaponInfo() {
  if (!game || !game.weapon) {
    ui.weaponInfo.innerHTML = '<b>Barehanded</b>Monsters deal full damage.';
    ui.weaponSlot.classList.add('empty');
    ui.weaponStack.style.setProperty('--stack-n', 0);
    return;
  }
  ui.weaponSlot.classList.remove('empty');
  const { card, slain } = game.weapon;
  const info = cardInfo(card);
  const limit = game.weaponLimit();
  ui.weaponInfo.innerHTML = `<b>${info.name} (${card.value})</b>
    Blocks ${card.value} damage.<br>
    ${limit === Infinity
      ? '<span class="limit fresh">Unbloodied: can strike any monster.</span>'
      : `<span class="limit">Can strike monsters of ${limit} or less.</span>`}
    ${slain.length ? `<br>${slain.length} slain` : ''}`;
}

function setStack(n) {
  ui.weaponStack.style.setProperty('--stack-n', n);
  ui.weaponStack.style.setProperty('--stack-gap', `calc(var(--cw) * ${Math.min(0.32, 2.2 / Math.max(1, n)).toFixed(3)})`);
}

function updatePlayable() {
  if (!game) return;
  game.room.forEach((card, slot) => {
    if (!card) return;
    const el = cardEls.get(card.id);
    if (!el) return;
    el.classList.toggle('playable', !busy && !game.over);
    el.classList.toggle('too-strong', card.type === 'monster' && !!game.weapon && !game.canUseWeaponOn(card));
  });
}

function updateAll() {
  updateTurnInfo();
  updateWeaponInfo();
  updatePlayable();
  ui.roomNum.textContent = game ? game.turn : 1;
  ui.best.textContent = best === null ? '—' : best;
}

// ---------------------------------------------------------------- dealing

async function dealCards(dealt) {
  let pileCount = game.dungeon.length + dealt.length;
  const arrivals = [];
  for (const { card, slot } of dealt) {
    const el = createCardEl(card);
    cardEls.set(card.id, el);
    bindCard(el);
    Object.assign(el.style, pileTopOffset(ui.dungeon));
    ui.dungeon.appendChild(el);
    pileCount--;
    renderPile(ui.dungeon, pileCount);
    audio.play('deal');
    el.style.transform = '';
    arrivals.push(
      fly(el, ui.slots[slot], { duration: 560, arc: 0.12, rotate: -4 }).then(() => {
        el.classList.remove('face-down');
        audio.play('flip');
      }),
    );
    await wait(140);
  }
  await Promise.all(arrivals);
  await wait(450);
}

function bindCard(el) {
  el.addEventListener('mouseenter', () => {
    if (el.classList.contains('playable')) audio.play('hover');
  });
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    const slotEl = el.parentElement;
    if (!slotEl || !slotEl.dataset.slot || slotEl.parentElement !== ui.room) return;
    onCardClick(Number(slotEl.dataset.slot));
  });
}

async function discardEl(el) {
  el.classList.remove('equipped', 'slain', 'latest', 'selected', 'playable', 'too-strong');
  el.style.left = '';
  await fly(el, ui.discard, { duration: 520, arc: 0.18, rotate: 6, style: pileTopOffset(ui.discard) });
  el.classList.add('face-down');
  await wait(380);
  el.remove();
  shownDiscard++;
  renderPile(ui.discard, shownDiscard);
}

// ---------------------------------------------------------------- input

function onCardClick(slot) {
  if (busy || !game || game.over) return;
  const card = game.room[slot];
  if (!card) return;
  audio.unlock();
  if (card.type === 'monster' && game.weapon) {
    if (choiceSlot === slot) {
      closeChoice();
      return;
    }
    openChoice(slot);
    return;
  }
  closeChoice();
  resolve(slot, 'barehanded');
}

function openChoice(slot) {
  closeChoice();
  const card = game.room[slot];
  const el = cardEls.get(card.id);
  choiceSlot = slot;
  el.classList.add('selected');
  const usable = game.canUseWeaponOn(card);
  const wDmg = Math.max(0, card.value - game.weapon.card.value);
  ui.choiceWeapon.disabled = !usable;
  ui.choiceWeaponDmg.innerHTML = usable
    ? `Take <b class="${wDmg === 0 ? 'zero' : ''}">${wDmg}</b> damage`
    : `Too strong (max ${game.weaponLimit()})`;
  ui.choiceBareDmg.innerHTML = `Take <b>${card.value}</b> damage`;
  ui.choice.classList.remove('hidden');
  const r = el.getBoundingClientRect();
  const cw = ui.choice.offsetWidth;
  const x = Math.min(window.innerWidth - cw / 2 - 8, Math.max(cw / 2 + 8, r.left + r.width / 2));
  let y = r.top - 26;
  if (y - ui.choice.offsetHeight < 8) y = r.bottom + ui.choice.offsetHeight + 10;
  ui.choice.style.left = `${x}px`;
  ui.choice.style.top = `${y}px`;
  audio.play('click');
  (usable ? ui.choiceWeapon : ui.choiceBare).focus({ preventScroll: true });
}

function closeChoice() {
  if (choiceSlot !== null && game) {
    const card = game.room[choiceSlot];
    if (card) cardEls.get(card.id)?.classList.remove('selected');
  }
  choiceSlot = null;
  ui.choice.classList.add('hidden');
}

ui.choiceWeapon.addEventListener('click', (e) => {
  e.stopPropagation();
  if (choiceSlot !== null && !ui.choiceWeapon.disabled) resolve(choiceSlot, 'weapon');
});
ui.choiceBare.addEventListener('click', (e) => {
  e.stopPropagation();
  if (choiceSlot !== null) resolve(choiceSlot, 'barehanded');
});
document.addEventListener('click', (e) => {
  if (!ui.choice.contains(e.target)) closeChoice();
});

// ---------------------------------------------------------------- resolving

async function resolve(slot, mode) {
  const card = game.room[slot];
  const el = cardEls.get(card.id);
  closeChoice();
  busy = true;
  el.classList.remove('selected', 'playable', 'too-strong');
  const previous = game.weapon ? { card: game.weapon.card, slain: game.weapon.slain.slice() } : null;
  const result = game.play(slot, mode);
  const name = cardInfo(card).name;
  if (result.type === 'weapon') log(`🗡️ Equipped the ${name}`);
  else if (result.type === 'potion') {
    log(result.wasted ? `🧪 ${name} wasted` : `🧪 Drank ${name} <span class="good">+${result.heal}</span>`);
  } else if (result.mode === 'weapon') log(`⚔️ Slew the ${name}, ${dmgText(result.damage)}`);
  else log(`✊ Fought the ${name} barehanded, ${dmgText(result.damage)}`);
  updatePlayable();
  updateTurnInfo();

  if (result.type === 'weapon') await animEquip(result, el);
  else if (result.type === 'potion') await animPotion(result, el);
  else if (result.mode === 'weapon') await animWeaponFight(result, el, previous);
  else await animBareFight(result, el);

  updateAll();
  if (result.gameOver) {
    await endGame();
    return;
  }
  if (result.turnComplete && result.dealt.length) {
    await wait(200);
    await dealCards(result.dealt);
  }
  busy = false;
  updateAll();
}

async function animEquip(result, el) {
  if (result.discarded.length) {
    audio.play('whoosh');
    const olds = result.discarded.map((c) => cardEls.get(c.id)).filter(Boolean);
    await Promise.all(olds.reverse().map((o, i) => wait(i * 80).then(() => discardEl(o))));
    result.discarded.forEach((c) => cardEls.delete(c.id));
  }
  setStack(0);
  audio.play('whoosh');
  await fly(el, ui.weaponSlot, { duration: 620, arc: 0.3, rotate: -10 });
  ui.weaponSlot.classList.remove('empty');
  el.classList.add('equipped');
  restart(el, 'arrive');
  restart(el, 'glint');
  audio.play('equip');
  const c = fx.center(el);
  fx.burst(c.x, c.y, 'spark', 30);
  fx.impact(c.x, c.y, 'gold');
  fx.flash('gold');
  fx.floatText(c.x, c.y - el.offsetHeight * 0.55, `${cardInfo(result.card).name} equipped`, 'info');
  await wait(650);
  el.classList.remove('arrive', 'glint');
}

async function animWeaponFight(result, el) {
  const weaponEl = cardEls.get(game.weapon.card.id);
  const n = game.weapon.slain.length;
  ui.weaponStack.querySelectorAll('.card.latest').forEach((x) => x.classList.remove('latest'));
  setStack(n);
  audio.play('whoosh');
  await fly(el, ui.weaponStack, { duration: 520, arc: 0.25, rotate: 8, style: { left: `calc(var(--stack-gap) * ${n})` } });
  el.classList.add('slain', 'latest');
  restart(weaponEl, 'swing');
  await wait(160);
  audio.play('slash');
  const c = fx.center(el);
  fx.slash(c.x, c.y, -35);
  setTimeout(() => fx.slash(c.x, c.y, 30), 90);
  restart(el, 'hit');
  fx.burst(c.x, c.y, 'spark', 45);
  fx.impact(c.x, c.y);
  fx.shake(0.45);
  await wait(260);
  if (result.damage > 0) {
    hurt(result, el);
  } else {
    audio.play('block');
    fx.floatText(c.x, c.y - el.offsetHeight * 0.5, 'Blocked!', 'block');
  }
  await wait(600);
  el.classList.remove('hit');
  weaponEl.classList.remove('swing');
}

async function animBareFight(result, el) {
  restart(el, 'lunge');
  audio.play('roar');
  await wait(330);
  const c = fx.center(el);
  fx.claws(c.x, c.y);
  hurt(result, el);
  await wait(380);
  audio.play('punch');
  restart(el, 'hit');
  fx.impact(c.x, c.y, 'red');
  fx.burst(c.x, c.y, 'spark', 18);
  await wait(380);
  el.classList.remove('lunge', 'hit', 'playable');
  el.classList.add('dissolve');
  fx.burst(c.x, c.y, 'smoke', 26);
  await wait(700);
  el.remove();
  cardEls.delete(result.card.id);
  shownDiscard++;
  renderPile(ui.discard, shownDiscard);
}

function hurt(result) {
  const dmg = result.damage;
  audio.play('hurt');
  fx.flash('hurt');
  fx.shake(Math.min(1.8, 0.5 + dmg / 7));
  const p = fx.center(ui.portrait);
  const bar = fx.center(ui.healthBar);
  fx.floatText(bar.x, bar.y + 34, `-${dmg}`, 'dmg');
  fx.burst(p.x, p.y, 'blood', 8 + dmg * 3);
  restart(ui.portrait, 'hurt');
  restart(ui.healthBar, 'shake');
  setHealth(result.health);
}

async function animPotion(result, el) {
  const c0 = fx.center(el);
  if (result.wasted) {
    el.classList.add('fizzle');
    audio.play('fizzle');
    fx.floatText(c0.x, c0.y - el.offsetHeight * 0.5, 'Wasted! One potion per room', 'wasted');
    fx.burst(c0.x, c0.y, 'smoke', 20);
    restart(el, 'hit');
    await wait(700);
    audio.play('shatter');
    fx.burst(c0.x, c0.y, 'shard', 30);
    el.classList.add('dissolve');
    await wait(650);
  } else {
    const t = fx.center(ui.healthBar);
    el.classList.add('flying');
    audio.play('whoosh');
    await el.animate(
      [
        { transform: 'none' },
        { transform: `translate(${(t.x - c0.x) * 0.45}px, ${(t.y - c0.y) * 0.45 - 70}px) scale(.95) rotate(-12deg)` },
        { transform: `translate(${t.x - c0.x}px, ${t.y - c0.y}px) scale(.3) rotate(-30deg)` },
      ],
      { duration: 680, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' },
    ).finished;
    el.classList.add('drink');
    audio.play('gulp');
    await wait(180);
    audio.play('heal');
    fx.flash('heal');
    fx.burst(t.x, t.y, 'heal', 60);
    fx.impact(fx.center(ui.portrait).x, fx.center(ui.portrait).y, 'green');
    restart(ui.portrait, 'healed');
    if (result.heal > 0) fx.floatText(t.x, t.y + 40, `+${result.heal}`, 'heal');
    else fx.floatText(t.x, t.y + 40, 'Already at full health', 'info');
    setHealth(result.health, true);
    await wait(600);
  }
  el.remove();
  cardEls.delete(result.card.id);
  shownDiscard++;
  renderPile(ui.discard, shownDiscard);
}

async function avoidRoom() {
  if (busy || !game || !game.canAvoid()) {
    if (game && !busy) audio.play('denied');
    return;
  }
  audio.unlock();
  busy = true;
  closeChoice();
  const leaving = game.roomCards().map((c) => cardEls.get(c.id));
  const res = game.avoid();
  log('🏃 Fled the room');
  updateTurnInfo();
  updatePlayable();
  audio.play('whoosh');
  leaving.forEach((e) => e.classList.add('face-down'));
  const mid = fx.center(ui.room);
  fx.floatText(mid.x, mid.y, 'You fled the room!', 'info');
  await wait(380);
  let pile = game.dungeon.length + res.dealt.length - leaving.length;
  await Promise.all(
    leaving.map((e, i) =>
      wait(i * 90).then(() =>
        fly(e, ui.dungeon, { duration: 480, arc: 0.15, style: pileTopOffset(ui.dungeon) }).then(() => {
          e.remove();
          pile++;
          renderPile(ui.dungeon, pile);
        }),
      ),
    ),
  );
  res.scooped.forEach((c) => cardEls.delete(c.id));
  await wait(150);
  await dealCards(res.dealt);
  busy = false;
  updateAll();
}

// ---------------------------------------------------------------- game flow

async function endGame() {
  busy = true;
  const score = game.score();
  const isBest = best === null || score > best;
  if (isBest) {
    best = score;
    localStorage.setItem('scoundrel.best', String(best));
  }
  const card = document.querySelector('.end-card');
  card.classList.toggle('won', game.won);
  card.classList.toggle('lost', !game.won);
  if (game.won) {
    ui.scene.classList.add('won');
    audio.play('victory');
    fx.flash('gold');
    for (let i = 0; i < 6; i++) {
      setTimeout(() => {
        fx.burst(window.innerWidth * (0.2 + Math.random() * 0.6), window.innerHeight * (0.25 + Math.random() * 0.4), 'gold', 50);
      }, i * 220);
    }
    $('end-crest').textContent = '👑';
    $('end-title').textContent = 'You Escaped!';
    $('end-sub').textContent = `The dungeon is cleared with ${game.health} health to spare.`;
  } else {
    ui.scene.classList.add('dead');
    ui.portrait.classList.add('dead');
    audio.play('death');
    $('end-crest').textContent = '💀';
    $('end-title').textContent = 'You Have Perished';
    const left = [...game.dungeon, ...game.roomCards()].filter((c) => c.type === 'monster');
    $('end-sub').textContent = `Slain in room ${game.turn}. ${left.length} monsters still lurk below.`;
  }
  ui.endUndoBtn.classList.toggle('hidden', !game.canUndo());
  $('end-score').textContent = score;
  $('end-best').textContent = `${best}${isBest ? ' ★' : ''}`;
  updateAll();
  await wait(game.won ? 1400 : 1100);
  if (!game.over) return; // undone while the death animation played
  ui.endOverlay.classList.remove('hidden');
}

// Rebuild the table from the engine state (used after undo).
function renderFromState() {
  clearTable();
  game.room.forEach((card, slot) => {
    if (!card) return;
    const el = createCardEl(card);
    el.classList.remove('face-down');
    cardEls.set(card.id, el);
    bindCard(el);
    ui.slots[slot].appendChild(el);
  });
  if (game.weapon) {
    const wEl = createCardEl(game.weapon.card);
    wEl.classList.remove('face-down');
    wEl.classList.add('equipped');
    cardEls.set(game.weapon.card.id, wEl);
    ui.weaponSlot.appendChild(wEl);
    const n = game.weapon.slain.length;
    setStack(n);
    game.weapon.slain.forEach((card, i) => {
      const el = createCardEl(card);
      el.classList.remove('face-down');
      el.classList.add('slain');
      if (i === n - 1) el.classList.add('latest');
      el.style.left = `calc(var(--stack-gap) * ${i + 1})`;
      cardEls.set(card.id, el);
      ui.weaponStack.appendChild(el);
    });
  }
  shownDiscard = game.discard.length;
  renderPile(ui.dungeon, game.dungeon.length);
  renderPile(ui.discard, shownDiscard);
  setHealth(game.health, true);
}

async function undoMove() {
  if (!game || !game.canUndo()) {
    if (game && !busy) audio.play('denied');
    return;
  }
  if (busy && !game.over) return;
  audio.unlock();
  closeChoice();
  busy = true;
  const before = new Set([...game.roomCards(), ...(game.weapon ? [game.weapon.card, ...game.weapon.slain] : [])].map((c) => c.id));
  const wasOver = game.over;
  game.undo();
  if (wasOver) {
    ui.endOverlay.classList.add('hidden');
    ui.scene.classList.remove('dead', 'won');
    ui.portrait.classList.remove('dead');
  }
  ui.log.firstElementChild?.remove();
  log('↶ Took back a move');
  audio.play('rewind');
  fx.flash('rewind');
  restart(ui.scene, 'rewinding');
  renderFromState();
  // Highlight the cards that came back.
  cardEls.forEach((el, id) => {
    if (!before.has(id)) {
      restart(el, 'arrive');
      restart(el, 'glint');
      const c = fx.center(el);
      fx.impact(c.x, c.y, 'gold');
    }
  });
  busy = false;
  updateAll();
  await wait(500);
  ui.scene.classList.remove('rewinding');
}

function clearTable() {
  document.querySelectorAll('#room .card, #weapon-stack .card, #dungeon .card, #discard .card').forEach((el) => el.remove());
  cardEls = new Map();
  shownDiscard = 0;
  setStack(0);
}

async function newGame() {
  closeChoice();
  ui.endOverlay.classList.add('hidden');
  ui.scene.classList.remove('dead', 'won');
  ui.portrait.classList.remove('dead');
  busy = true;
  clearTable();
  ui.log.innerHTML = '';
  log('🕯️ You descend into the dungeon');
  game = new Game();
  renderPile(ui.dungeon, game.dungeon.length);
  renderPile(ui.discard, 0);
  setHealth(MAX_HEALTH);
  updateAll();
  await wait(250);
  const dealt = game.startTurn();
  updateAll();
  await dealCards(dealt);
  busy = false;
  updateAll();
}

// ---------------------------------------------------------------- chrome: sound, fullscreen, overlays

const ICONS = {
  soundOn: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0014 8v8a4.5 4.5 0 002.5-4zM14 3.2v2.1a7 7 0 010 13.4v2.1a9 9 0 000-17.6z"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm18.7 1.3l-1.4-1.4L18 11.2l-2.3-2.3-1.4 1.4 2.3 2.3-2.3 2.3 1.4 1.4 2.3-2.3 2.3 2.3 1.4-1.4-2.3-2.3z"/></svg>',
  fsEnter: '<svg viewBox="0 0 24 24"><path d="M4 4h6v2H6v4H4V4zm10 0h6v6h-2V6h-4V4zM4 14h2v4h4v2H4v-6zm14 0h2v6h-6v-2h4v-4z"/></svg>',
  fsExit: '<svg viewBox="0 0 24 24"><path d="M8 4h2v6H4V8h4V4zm6 0h2v4h4v2h-6V4zM4 14h6v6H8v-4H4v-2zm10 0h6v2h-4v4h-2v-6z"/></svg>',
};

function updateSoundBtn() {
  ui.soundBtn.innerHTML = audio.isMuted() ? ICONS.soundOff : ICONS.soundOn;
}

const fsSupported = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;

function enterFullscreen() {
  if (!fsSupported || fsElement()) return;
  const root = document.documentElement;
  const req = root.requestFullscreen || root.webkitRequestFullscreen;
  try {
    const p = req.call(root, { navigationUI: 'hide' });
    if (p && p.catch) p.catch(() => {});
  } catch { /* ignore */ }
}

function exitFullscreen() {
  if (!fsElement()) return;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  exit.call(document);
}

function toggleFullscreen() {
  if (fsElement()) exitFullscreen();
  else enterFullscreen();
}

function updateFsBtn() {
  ui.fsBtn.innerHTML = fsElement() ? ICONS.fsExit : ICONS.fsEnter;
  ui.fsBtn.title = fsElement() ? 'Exit full screen (Esc)' : 'Full screen (F)';
}

if (!fsSupported) ui.fsBtn.style.display = 'none';
document.addEventListener('fullscreenchange', updateFsBtn);
document.addEventListener('webkitfullscreenchange', updateFsBtn);

ui.fsBtn.addEventListener('click', () => { audio.play('click'); toggleFullscreen(); });
ui.soundBtn.addEventListener('click', () => {
  audio.unlock();
  audio.setMuted(!audio.isMuted());
  updateSoundBtn();
  audio.play('click');
});

let newConfirmTimer = null;
ui.newBtn.addEventListener('click', () => {
  audio.unlock();
  audio.play('click');
  const midRun = game && !game.over && (game.turn > 1 || game.chosenThisTurn > 0);
  if (midRun && !newConfirmTimer) {
    ui.newBtn.textContent = 'Abandon run?';
    newConfirmTimer = setTimeout(() => { ui.newBtn.textContent = 'New run'; newConfirmTimer = null; }, 2500);
    return;
  }
  clearTimeout(newConfirmTimer);
  newConfirmTimer = null;
  ui.newBtn.textContent = 'New run';
  if (!busy || (game && game.over)) newGame();
});
ui.avoidBtn.addEventListener('click', (e) => { e.stopPropagation(); avoidRoom(); });
ui.undoBtn.addEventListener('click', (e) => { e.stopPropagation(); undoMove(); });
ui.endUndoBtn.addEventListener('click', () => undoMove());

function start(fullscreen) {
  audio.unlock();
  audio.play('click');
  if (fullscreen) enterFullscreen();
  ui.titleOverlay.classList.add('hidden');
  started = true;
  newGame();
}
$('btn-start').addEventListener('click', () => start(false));
$('btn-again').addEventListener('click', () => { audio.play('click'); newGame(); });

function openHelp() {
  audio.play('click');
  ui.helpOverlay.classList.remove('hidden');
}
function closeHelp() {
  audio.play('click');
  ui.helpOverlay.classList.add('hidden');
}
$('btn-help').addEventListener('click', openHelp);
$('btn-title-help').addEventListener('click', openHelp);
$('btn-help-close').addEventListener('click', closeHelp);

document.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if ((e.metaKey || e.ctrlKey) && key === 'z' && started && ui.helpOverlay.classList.contains('hidden')) {
    e.preventDefault();
    undoMove();
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (key === 'escape') {
    closeChoice();
    if (!ui.helpOverlay.classList.contains('hidden')) closeHelp();
    return;
  }
  if (key === 'f') { toggleFullscreen(); return; }
  if (key === 'm') { ui.soundBtn.click(); return; }
  if (key === 'h' || key === '?') {
    if (ui.helpOverlay.classList.contains('hidden')) openHelp(); else closeHelp();
    return;
  }
  if (!started) {
    if (key === 'enter') start(false);
    return;
  }
  if (!ui.helpOverlay.classList.contains('hidden')) return;
  if (!ui.endOverlay.classList.contains('hidden')) {
    if (key === 'enter' || key === 'n') newGame();
    else if (key === 'z' || key === 'u') undoMove();
    return;
  }
  if (key === 'z' || key === 'u') { undoMove(); return; }
  if (key >= '1' && key <= '4') onCardClick(Number(key) - 1);
  else if (key === 'w' && choiceSlot !== null) ui.choiceWeapon.click();
  else if (key === 'b' && choiceSlot !== null) ui.choiceBare.click();
  else if (key === 'a') avoidRoom();
  else if (key === 'n') ui.newBtn.click();
});

// Initial paint behind the title screen.
updateSoundBtn();
updateFsBtn();
setHealth(MAX_HEALTH);
renderPile(ui.dungeon, 44);
renderPile(ui.discard, 0);
updateWeaponInfo();
ui.best.textContent = best === null ? '—' : best;
ui.avoidBtn.disabled = true;

// Expose for debugging in the console.
window.scoundrel = { get game() { return game; }, rankLabel };
