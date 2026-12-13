# 🚩 Ashen Banner

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/bailinlong1-collab/turn-based-tactics-game-20261213/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/bailinlong1-collab/turn-based-tactics-game-20261213/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

[![make.fun](https://img.shields.io/badge/make.fun-turn--based%20tactics-e8b64c)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![license](https://img.shields.io/badge/license-MIT-ffc857)](LICENSE)
[![no build step](https://img.shields.io/badge/build-none%20(static%20files)-4cc9f0)](#play)

A complete, original **turn-based tactics game** in plain static files — no build
step, no network requests, no dependencies. The Ember Warlord has burned the river
road and seized the old fort: lead **five heroes** through a **three-chapter
campaign** of grid battles and take the banner back.

![Mid-battle — movement range, weapon range, turn order](screenshots/1-battle.jpg)

## Play

Serve the `game/` folder with any static server and open it in desktop Chrome:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

**Mouse:** click a hero, click a blue tile to move, then Attack / Ability / Heal /
Wait (or Undo). Hover an enemy in range for the combat forecast.
**Keyboard:** arrows move the cursor, `Enter` confirm, `Tab` next unit,
`D` danger zone, `E` end turn, `Esc` cancel, `H` help, `M` mute.

## The game

- **Five heroes, five roles** — Rowan the Knight (Shield Wall), Wren the Archer
  (Volley, range 2–3), Sable the Mage (area Fireball), Mira the Cleric
  (Radiant Mend), Fox the Rogue (Vanish Strike). Abilities recharge over turns.
- **Real tactics rules** — terrain movement costs and cover (forest +20 avoid,
  hills extend bow/tome range, forts and villages heal), weapon ranges,
  counterattacks, double strikes at +4 speed, crits, support bonuses for
  flanking, and a danger-zone overlay showing every tile the enemy can strike.
- **Combat forecast** — damage × strikes, hit % and crit % for both sides before
  you commit, including the counterattack.
- **Enemy AI** — foes pathfind over terrain, pick the attack with the best
  expected outcome (kills first, counter-death avoided), advance in formation,
  and arrive as reinforcements; the Warlord holds his fort until you close in.
- **Campaign** — rout the raiders, seize the fort, then defeat Warlord Vex.
  Heroes gain XP, level up with stat gains, and stay dead if they fall.
  Star ratings against par turns, score, Normal/Hard difficulty.
- **Presentation** — hand-drawn canvas units and terrain, move/attack animation,
  particles and damage floaters, phase banners, battle log, and WebAudio sound
  effects with a soft lute loop. Everything is generated in code; no assets.

![Combat forecast and danger zone at the old fort](screenshots/2-forecast.jpg)
![Chapter III — Warlord Vex beneath the ashen banner](screenshots/3-boss.jpg)

## Structure

- `game/index.html` — the whole game (HTML/CSS/JS, no dependencies, offline).
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to `/output`
  and writes the judge's `dossier.json` via `vendor/makefun-game.ts`.
- `serve.ts` — tiny static server for local play (`node serve.ts`).
- `shots.json` — the `?shot=` staging states used for the screenshots.

Built by an AI agent for make.fun's "Make the best turn-based tactics game"
bounty. MIT licensed.
