# Scoundrel

An animated, browser-based version of **Scoundrel**, the single player rogue-like card game by Zach Gage and Kurt Bieg ([original rules, PDF](http://stfj.net/art/2011/Scoundrel.pdf)).

**Play:** https://mendus59.github.io/scoundrel/

## Features

- Full rules: 44-card dungeon, rooms of four, fleeing (never twice in a row), binding weapons that degrade, one potion per room, and official scoring.
- Themed cards: monsters (clubs and spades), weapons (diamonds) and potions (hearts), each with its own art, name and colour.
- Animated dealing, flipping, hovering cards that bob, weapon swings and slashes, monster lunges with claw marks, healing motes, screen shake, damage numbers and particles.
- Procedurally generated sound effects and dungeon ambience (Web Audio, no audio files).
- Starts windowed; full screen mode with `F` or the button (`Esc` leaves it).
- Keyboard controls: `1`–`4` pick a card, `W`/`B` fight with weapon or barehanded, `A` flee, `Z` undo, `M` mute, `H` rules, `N` new run.
- Undo moves within a room until new information is revealed (a room is fled or new cards are dealt), including taking back a fatal move.
- Works on desktop and phones. Best score is saved in your browser.

## Rules note

The PDF says a used weapon can only strike monsters of "lower value (less than equal)" than the last monster it slew. This version reads that as **equal or lower**.

## Development

No build step. Serve the folder with any static server:

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

Run the rules engine tests (Node 18+):

```sh
npm test
```

Code layout:

- `js/engine.js` rules engine (pure, tested in `test/`)
- `js/main.js` UI, input and animation choreography
- `js/cards.js` themed card faces
- `js/fx.js` particles and visual effects
- `js/audio.js` synthesised sound
- `css/style.css` the dungeon theme
