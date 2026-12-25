# orbit

A one-tap mobile game. A ball circles a planet, and a tap releases it in a straight line.
Hit the dashed arc of the next planet to score +1. Fly over a planet to score +2.

**Play:** https://oleksandrnegriyko.github.io/Orbit/

Arcs:

- white: normal;
- orange: narrow, close to the planet (from 10 points);
- pink: melting, leave before it disappears (from 20 points);
- light blue: with a gap (from 30 points). The ball can fly in through it, then it either crashes into the planet or is caught by the far side of the arc;
- two colors at once: two complications (from 45 points).

The game ends when the ball leaves the screen, crashes into a planet inside a gap, or the arc melts away.

## How to run

Download the whole folder and double-click `index.html`. There is nothing to install.

Controls: tap on a phone, click or press Space on a computer.

## Files

- `settings.js`: all the game's numbers, feel free to change them. `startScore` starts the game from a chosen score for testing
- `world.js`: creates random planets
- `game.js`: movement, camera, drawing, score
- `index.html`: the game page
