---
name: punchy-hits
description: Makes hits, strikes and impacts in a game feel powerful ("juicy") using flash, sound, particles, knockback, shake and freeze, plus a finishing pop. Use when a punch, sword strike, duel, collision or correct-answer moment feels weak or flat, or when asked to add juice, impact or game feel.
---

# Punchy hits

Source: the reel "How to make a punch juicy" by vasilev.yegor, https://www.instagram.com/reel/DecdQ9ltnjf/

A hit is done when it reads clearly with the sound off, reads clearly with the screen covered, and every effect starts on the same impact frame.

## The recipe

The order and the effects come from the reel. The reel gives no numbers: the values here are starting points to tune by eye.

| Step | What happens | Start with |
|---|---|---|
| 1. Flash | The one who is hit turns white | 50–80 ms |
| 2. Sound | A sharp whack exactly on the impact frame | under 150 ms long, instant attack |
| 3. Particles | They blast out in the direction of the hit | a cone of about 60°, 20–40 pieces |
| 4. Knockback | The one who is hit slides away; the attacker bounces back a little | 0.4 m and 0.1 m, eased out over 200 ms |
| 5. Shake and freeze | A tiny screen shake, and the game holds still | freeze 60–90 ms, shake gone in 200 ms |
| Finish | Out of health: pop like a balloon | swell to 1.25× in 80 ms, then burst |

- Freeze the characters and particles, not the sound, the screen buttons or any answer timer. A frozen timer or button looks like a crash.
- Scale all of it with importance: small for a normal hit, largest for the last one. If every hit is huge, none stands out.
- Limit the flash to the character, never the whole screen, and to no more than three a second, because fast full-screen flashing can trigger seizures.
- Respect the player's shake and sound settings and `prefers-reduced-motion`. Flash, sound and knockback must carry the hit alone.

## In the Kotoba Samurai game

Nobody fights by hand here: a right answer is the player's strike, a wrong one is the opponent's. Hits happen in duels.

- `strike(mine, last)` in `japanese/village3d.js` is the hit. The blow lands 210 ms after the swing starts, and `last` marks the finishing blow.
- `japanese/village.js` calls it and plays `clang` or `hurt` on the same 210 ms delay. Change both delays together, or sound and picture drift apart.
- Already there: the sound, sparks from `burst`, shake (behind the `shake` setting), and the hit, fall and win poses.
- Missing: flash, knockback, freeze and the finishing pop. The sparks fly in every direction, so they also need a direction.
- Characters may share materials. Flash a copy or a per-character value, or everyone dressed alike turns white.
- Move a knocked-back character back to its duel spot before the next swing, since the spark position is worked out from the distance between the two.
- Keep the pop playful: petals or paper scraps, no blood. This is a learning game.
