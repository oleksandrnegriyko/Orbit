# orbit

A one-tap mobile game. A ball circles a planet, and a tap releases it in a straight line.
Hit the glowing arc of the next planet to be caught by it.

**Play:** https://oleksandrnegriyko.github.io/Orbit/

## Modes

- **Journey:** 11 levels on a constellation map. Each one has 20 planets: about half show something new, the rest repeat what you already know. The last level, The Core, has five waves of 10 planets with a checkpoint after each: Velocity, Fracture, Inferno, Abyss and Singularity, where every planet stands for one of the ten levels. Finish it to get Complete, or without a single loss to get Flawless. A finished level shows how many jumps it took: flying over a planet saves one.
- **Endless:** everything at random from the first planet. The best score is saved.
- **Atlas:** a page for every arc and obstacle, with a live example and a place to try it without losing. Pages open as you meet things in Journey.

Points: the next planet +1, flying over one planet +2, over two +3.

## Arcs and obstacles

| Color | What it does |
| --- | --- |
| Gray-white | Normal |
| Cyan | Narrow: close to the planet |
| Orange | Melting: leave before it disappears |
| Violet | Gap: a hole faces the previous planet. The ball can fly in through it, then it either crashes into the planet or is caught by the far side |
| Pink, small arrow | Spinning gap: the hole moves around |
| Lime, running arrows | Accelerating: every turn is faster, up to a limit. Three arrows: sharp |
| Mint, two arrows | Reverse: the ball changes direction, and blinks before it does. Double arrows: it happens more often |
| Blue, coiled | Spiral: the orbit shrinks until the ball touches the planet. The shorter the tail, the less time |
| Gray rocks, outline in the planet's color | Asteroids: dangerous only in flight |
| Black, white dust | Black hole: bends the flight inside the circle of dust and swallows the ball at the center. Dots show the future flight, red dots mean it ends in a crash |

An arc with several complications has the color of the most dangerous one and the shapes of all of them.

## How to run

Download the whole folder and double-click `index.html`. There is nothing to install.

Controls: tap on a phone, click or press Space on a computer.

## Files

- `settings.js`: all the numbers, colors and levels, a switch for each mechanic, and test options
- `mechanics/`: one small file per mechanic. Everything registered there gets into Endless automatically
- `physics.js`: orbits, flights and the check that every jump is possible
- `world.js`: creates planets and builds the road ahead of the ball in small pieces
- `draw.js`: stars, planets, arcs, buttons
- `play.js`: one run of the game
- `journey.js`: levels, checkpoints, finish line
- `core.js`: the final level: waves, checkpoints, losses, Continue and Start over
- `dawn.js`: the sunrise after a finished level
- `atlas.js`: the pages about arcs and obstacles
- `menu.js`, `map.js`: the main menu and the level map
- `main.js`: screens, taps, main loop
- `index.html`: the game page

After changing a file, raise the number after `?v=` in `index.html`, so browsers don't keep the old one.
To try something quickly, use `test` at the top of `settings.js`.
