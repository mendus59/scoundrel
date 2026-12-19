// Themed card faces: monsters (clubs & spades), weapons (diamonds), potions (hearts).
import { rankLabel, SUIT_SYMBOL } from './engine.js';

const MONSTERS = {
  S: {
    2: ['Plague Rat', '🐀'], 3: ['Cave Bat', '🦇'], 4: ['Giant Spider', '🕷️'], 5: ['Skeleton', '💀'],
    6: ['Ghoul', '🧟'], 7: ['Phantom', '👻'], 8: ['Vampire', '🧛'], 9: ['Werewolf', '🐺'],
    10: ['Ogre', '👹'], 11: ['Minotaur', '🐂'], 12: ['Lich Queen', '🧙‍♀️'], 13: ['Demon Lord', '😈'],
    14: ['Ancient Dragon', '🐉'],
  },
  C: {
    2: ['Ooze', '🦠'], 3: ['Scorpion', '🦂'], 4: ['Pit Viper', '🐍'], 5: ['Goblin', '👺'],
    6: ['Cutthroat', '🥷'], 7: ['Dire Boar', '🐗'], 8: ['Troll', '🧌'], 9: ['Kraken', '🦑'],
    10: ['Beholder', '👁️'], 11: ['Sabretooth', '🐅'], 12: ['Sea Witch', '🧜‍♀️'], 13: ['Stone Giant', '🗿'],
    14: ['Hydra', '🐲'],
  },
};

const WEAPONS = {
  2: ['Rusty Shiv', 'dagger', 'rust'], 3: ['Dagger', 'dagger', 'iron'], 4: ['Spiked Club', 'mace', 'iron'],
  5: ['Spear', 'spear', 'iron'], 6: ['Hand Axe', 'axe', 'steel'], 7: ['Short Sword', 'sword', 'steel'],
  8: ['Battle Axe', 'battleaxe', 'gold'], 9: ['Warhammer', 'hammer', 'gold'], 10: ['Runeblade', 'greatsword', 'rune'],
};

const POTIONS = {
  2: 'Minor Tonic', 3: 'Herbal Draught', 4: 'Healing Vial', 5: 'Red Philter', 6: 'Vital Brew',
  7: 'Greater Potion', 8: 'Troll Blood', 9: 'Phoenix Tear', 10: 'Elixir of Life',
};

const METALS = {
  rust: ['#6b3f24', '#b9784a', '#5a3a2a'],
  iron: ['#5d6670', '#c4ccd4', '#3d2b1f'],
  steel: ['#8fa3b8', '#f4f8ff', '#4a2f1d'],
  gold: ['#9aa9ba', '#ffffff', '#7a5418'],
  rune: ['#5fd7ff', '#e9fbff', '#2b1d4a'],
};

export function cardInfo(card) {
  if (card.type === 'monster') {
    const [name, glyph] = MONSTERS[card.suit][card.rank];
    return { name, glyph, label: 'Damage' };
  }
  if (card.type === 'weapon') {
    const [name, kind, tier] = WEAPONS[card.rank];
    return { name, kind, tier, label: 'Attack' };
  }
  return { name: POTIONS[card.rank], label: 'Heal' };
}

function weaponSvg(kind, tier, id) {
  const [dark, light, grip] = METALS[tier];
  const accent = tier === 'gold' || tier === 'rune' ? '#f5c451' : '#8b8f96';
  const g = `wg${id}`;
  const parts = {
    dagger: `<polygon points="50,22 56,32 56,60 44,60 44,32" fill="url(#${g})"/>
      <line x1="50" y1="28" x2="50" y2="58" stroke="${dark}" stroke-width="1.5"/>
      <rect x="37" y="59" width="26" height="5" rx="2" fill="${accent}"/>
      <rect x="46.5" y="64" width="7" height="16" rx="2" fill="${grip}"/>
      <circle cx="50" cy="83" r="4.5" fill="${accent}"/>`,
    sword: `<polygon points="50,8 57,18 57,62 43,62 43,18" fill="url(#${g})"/>
      <line x1="50" y1="14" x2="50" y2="60" stroke="${dark}" stroke-width="2"/>
      <path d="M32 62 Q50 58 68 62 L68 67 Q50 64 32 67Z" fill="${accent}"/>
      <rect x="46.5" y="67" width="7" height="18" rx="2" fill="${grip}"/>
      <circle cx="50" cy="89" r="5" fill="${accent}"/>`,
    greatsword: `<polygon points="50,2 59,14 59,64 41,64 41,14" fill="url(#${g})"/>
      <line x1="50" y1="10" x2="50" y2="62" stroke="#2bb5e6" stroke-width="2.5"/>
      <g fill="#bff3ff" opacity=".9"><circle cx="50" cy="22" r="2"/><circle cx="50" cy="34" r="2"/><circle cx="50" cy="46" r="2"/></g>
      <path d="M26 63 Q50 56 74 63 L74 69 Q50 64 26 69Z" fill="${accent}"/>
      <rect x="46" y="69" width="8" height="20" rx="2" fill="${grip}"/>
      <polygon points="50,89 56,95 50,100 44,95" fill="${accent}"/>`,
    spear: `<rect x="48" y="24" width="4" height="72" rx="2" fill="${grip}"/>
      <polygon points="50,2 58,20 50,30 42,20" fill="url(#${g})"/>
      <rect x="45" y="29" width="10" height="4" rx="1" fill="${accent}"/>`,
    mace: `<rect x="47" y="40" width="6" height="54" rx="2" fill="${grip}"/>
      <g fill="${light}">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<polygon points="50,6 54,16 46,16" transform="rotate(${a} 50 28)"/>`).join('')}</g>
      <circle cx="50" cy="28" r="14" fill="url(#${g})"/>
      <rect x="45" y="40" width="10" height="4" fill="${accent}"/>`,
    axe: `<rect x="47" y="8" width="6" height="86" rx="2" fill="${grip}"/>
      <path d="M53 14 C72 6 84 26 80 46 C72 38 62 38 53 40Z" fill="url(#${g})"/>
      <path d="M80 46 C84 26 72 6 53 14" fill="none" stroke="${light}" stroke-width="2"/>`,
    battleaxe: `<rect x="47" y="6" width="6" height="88" rx="2" fill="${grip}"/>
      <path d="M53 12 C74 4 88 26 82 48 C72 40 62 40 53 42Z" fill="url(#${g})"/>
      <path d="M47 12 C26 4 12 26 18 48 C28 40 38 40 47 42Z" fill="url(#${g})"/>
      <circle cx="50" cy="27" r="4" fill="${accent}"/>`,
    hammer: `<rect x="47" y="26" width="6" height="68" rx="2" fill="${grip}"/>
      <rect x="26" y="10" width="48" height="22" rx="3" fill="url(#${g})"/>
      <rect x="26" y="10" width="48" height="5" rx="2" fill="${light}" opacity=".6"/>
      <rect x="44" y="12" width="12" height="18" fill="${accent}"/>
      <rect x="44" y="90" width="12" height="6" rx="2" fill="${accent}"/>`,
  };
  return `<svg viewBox="0 0 100 100" class="weapon-svg ${tier}" aria-hidden="true">
    <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${dark}"/><stop offset=".5" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/>
    </linearGradient></defs>
    <g transform="rotate(35 50 50)">${parts[kind]}</g></svg>`;
}

function potionSvg(value, id) {
  const fill = 0.25 + (value / 10) * 0.7;
  const colors = value <= 4 ? ['#ff4d6d', '#a4133c'] : value <= 7 ? ['#ff5ec4', '#8a1c7c'] : ['#ffcf4d', '#d1451b'];
  const top = 90 - fill * 56;
  const c = `pc${id}`;
  const l = `pl${id}`;
  const bubbles = Array.from({ length: 5 }, (_, i) =>
    `<circle class="bubble" cx="${38 + i * 6}" cy="84" r="${1.5 + (i % 3)}" style="animation-delay:${(i * 0.37).toFixed(2)}s"/>`).join('');
  return `<svg viewBox="0 0 100 100" class="potion-svg" aria-hidden="true">
    <defs>
      <clipPath id="${c}"><circle cx="50" cy="62" r="27"/></clipPath>
      <radialGradient id="${l}" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></radialGradient>
    </defs>
    <rect x="42" y="14" width="16" height="22" rx="3" fill="rgba(200,230,255,.25)" stroke="rgba(255,255,255,.55)" stroke-width="2"/>
    <rect x="39" y="6" width="22" height="10" rx="3" fill="#8b5a2b"/>
    <circle cx="50" cy="62" r="28" fill="rgba(200,230,255,.15)"/>
    <g clip-path="url(#${c})">
      <rect x="20" y="${top}" width="60" height="60" fill="url(#${l})"/>
      <ellipse class="liquid-wave" cx="50" cy="${top}" rx="30" ry="3" fill="${colors[0]}" opacity=".8"/>
      <g fill="rgba(255,255,255,.6)">${bubbles}</g>
    </g>
    <circle cx="50" cy="62" r="28" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="2.5"/>
    <path d="M33 52 Q36 42 45 39" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".7"/>
    ${value >= 8 ? '<path d="M38 36 L62 36" stroke="#f5c451" stroke-width="3"/>' : ''}
  </svg>`;
}

const STAT_ICONS = {
  monster: '<svg viewBox="0 0 24 24"><path d="M12 2C7 2 4 6 4 10c0 3 1.5 5 3 6v3h2v-2h2v2h2v-2h2v2h2v-3c1.5-1 3-3 3-6 0-4-3-8-8-8zm-3.5 11a2 2 0 110-4 2 2 0 010 4zm7 0a2 2 0 110-4 2 2 0 010 4z" fill="currentColor"/></svg>',
  weapon: '<svg viewBox="0 0 24 24"><path d="M14.5 3L21 3l0 6.5-9.6 9.6 1.4 1.4-1.4 1.4-2.1-2.1-3.5 3.5-1.4-1.4 3.5-3.5-2.1-2.1 1.4-1.4 1.4 1.4z" fill="currentColor"/></svg>',
  potion: '<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.5-9.3C1 8.2 3.4 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.6 0 6 3.7 4.5 7.2C19.5 16.4 12 21 12 21z" fill="currentColor"/></svg>',
};

export function statIcon(type) {
  return STAT_ICONS[type];
}

let uid = 0;

export function createCardEl(card) {
  const info = cardInfo(card);
  const id = `${card.id}-${uid++}`;
  const el = document.createElement('div');
  el.className = `card ${card.type} suit-${card.suit} face-down`;
  el.dataset.id = card.id;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', `${info.name}, ${info.label.toLowerCase()} ${card.value}`);
  let art;
  if (card.type === 'monster') art = `<div class="glyph">${info.glyph}</div>`;
  else if (card.type === 'weapon') art = weaponSvg(info.kind, info.tier, id);
  else art = potionSvg(card.value, id);
  const corner = `<span class="rank">${rankLabel(card.rank)}</span><span class="suit">${SUIT_SYMBOL[card.suit]}</span>`;
  el.innerHTML = `
    <div class="card-shadow"></div>
    <div class="card-lift"><div class="card-bob">
      <div class="card-flip">
        <div class="card-face card-front">
          <div class="frame">
            <div class="corner tl">${corner}</div>
            <div class="art">${art}</div>
            <div class="name">${info.name}</div>
            <div class="stat" title="${info.label}">${STAT_ICONS[card.type]}<b>${card.value}</b></div>
          </div>
          <div class="sheen"></div>
        </div>
        <div class="card-face card-back"><div class="back-emblem"></div></div>
      </div>
    </div></div>`;
  return el;
}

export function createBackEl() {
  const el = document.createElement('div');
  el.className = 'card face-down static';
  el.innerHTML = `<div class="card-shadow"></div><div class="card-lift"><div class="card-bob"><div class="card-flip">
    <div class="card-face card-front"></div>
    <div class="card-face card-back"><div class="back-emblem"></div></div></div></div></div>`;
  return el;
}
