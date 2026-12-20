# On the Brink

[**Play in your browser**](https://xmo101.github.io/onthebrink/)

A single-player, 3D inline skating game inspired by *Brink!* (1998). Skate to cover an $800 mortgage shortfall, decide whether to take a sponsorship and try to beat your best line. The riders, courses, dialogue, soundtrack and art are original. The story takes liberties with the film for gameplay.

## Play

Use a browser with WebGL 2 and hardware acceleration. A desktop keyboard or a phone in landscape works best. Choose **Skate Park** for a 75-second Pup ’n’ Suds jam. Find all five golden paws and score 12,000. Each paw is worth 1,000. The map shows your heading, the remaining paws, rails and ramps. Park jam records are separate from story scores.

The story now opens on the same hill: Venice Beach is a branching 1.4 km descent to the pier. Choose **Downhill Run** to race it against the clock as Sundown Grade. Both hills have named gaps that pay out when you cross them without touching the ground: car hops, roof gaps, the canal and the pier. You can clear the water off a kicker, grind a rail across it or take a bridge. Take the rooftops, the main street or the banked gully, grind the plaza handrails, pick the truck yard or the rail chain, then clear the canal by the bridge or a kicker. Reach the pier in 80 seconds. This run uses the force-based skating model in `physics.js`: speed comes from stride power, drag and the slope, grip limits how hard you can turn, and jumps and landings are ballistic.

Choose **Story Mode** for the campaign. For untimed practice, select **Free Skate** and pick the park, boardwalk or halfpipe. Both race courses are also available. Pause and select **End run** to finish a practice session.

| Action | Keyboard |
| --- | --- |
| Steer | ← → or A D |
| Accelerate and brake | ↑ ↓ or W S |
| Jump or pump before a ramp lip | Space |
| Spin, grab and flip | Z, X and C |
| Stale grab or rocket air | Steer left or right while tapping X |
| Keep a combo alive on landing | Hold Shift or V, release to score |
| Retry or turn around on the beach in Free Skate | R |
| Pause and resume | Esc or P |
| Toggle audio and fullscreen | M and F |
| Navigate menus | Arrow keys, Enter, Esc |

On touchscreens, hold the lightning bolt to accelerate. Slide your thumb left or right on the bolt to steer. Hold **Link** before landing to keep a combo going.

### First line

In the park, hold **↑** to hit the first ramp. Press **Space** near the top to pump, tap **Z** to spin, then **X** to grab. Land on the center rail and tap **C** for a Makio. Jump off, then hold **Shift** before landing to roll into a wheelie. Jump again or release Shift to bank the combo before the balance meter empties.

A trick button on flat ground starts a hop. Tap different tricks on a rail to switch grinds. Combining moves increases the multiplier, and repeating a line cuts its value. Chain a rail or ramp with three different moves for a Soul Rush. In a race, stay just behind another skater to build up speed and draft past.

| Chapter | Challenge | Prize |
| --- | --- | --- |
| Venice Beach | Skate the hill down to the pier in 90 seconds, grinding two rails and earning 5,000 points on the way | $100 |
| Pacific High | Beat both X-Bladz racers down the hillside campus, from the front steps to the gym | $100 |
| Canyon Road | With Pup ’n’ Suds, clear six gravel patches. With X-Bladz, finish within 28 seconds. | $200 |
| Sunset Vert | Match four crew calls and earn 12,000 points in 45 seconds. Your last jump counts. | $400 |

The two downhills and the halfpipe run on the force model in `physics.js`. On the halfpipe you drop in from the deck, and air comes from pumping: press **Space** as you climb a wall to straighten up through the curve and pop off the lip.

Check **Tape Deck** for hints. Collect the four VHS tapes across either mode to unlock Silver Skates in Free Skate. The game saves story progress, the team choice, tapes, best scores and the audio setting in local storage under `onthebrink:profile:v2`. The save belongs to the current browser and origin. Private browsing and local file settings may limit persistence.

## Run from source

Use Node.js 22.12+ or 24 and npm.

```sh
npm ci
npm run dev
```

The development server uses port 3000. For a cloud workspace run `npm run dev -- --host 0.0.0.0`.

```sh
npm test
npm run build
npm run preview
```

Stop the development server before using the preview on the same port. The production build is a portable `dist/index.html` containing the code, fonts, art and library notices. It requires no remote assets, accounts or backend. Any static HTTP server can serve the file.

## Publishing

Every push to `main` runs [Publish game](https://github.com/Xmo101/onthebrink/actions/workflows/pages.yml). It tests the game, builds the standalone HTML file and publishes it to GitHub Pages. The final check compares the live game with the build. Refresh the game after deployment to load the update.

Keep source changes on `main` or a feature branch. The workflow manages the `gh-pages` branch and writes the deployed source revision to [version.txt](https://xmo101.github.io/onthebrink/version.txt).

## Working together

The simulation splits each display frame into steps of at most 1/120 second and runs without a canvas. Three.js renders the terrain and animated riders. Web Audio synthesizes the music and skate sounds. The renderer and simulation share course dimensions so changes to rails, ramps and obstacles stay in sync.

| Change | Files in `src/` |
| --- | --- |
| Tune speed, collisions, tricks and scoring | `run.js` |
| Change park movement or placement | `park.js`, `park-layout.js`, `motion.js` |
| Edit park art or collectibles | `park-surfaces.js`, `park-environment.js`, `paws.js` |
| Edit hill routes, physics and surfaces | `hill-layout.js`, `hill.js`, `hill-view.js`, `hill-surface.js` |
| Tune rivals and drafting | `race.js` |
| Edit courses, payouts, events and tape clues | `courses.js` |
| Build one location | `boardwalk.js`, `school.js`, `canyon.js` or `vert.js` |
| Adjust scenery and rideable objects | `scenery.js`, `props.js` |
| Change the follow camera, lighting and lens effects | `camera.js`, `world.js`, `optics.js` |
| Adjust the coastline and city skyline | `art/pacific.webp`, `scenery.js`, `horizon.js` |
| Work on poses, team kit and skate effects | `skater.js`, `jersey.js`, `rider-shadow.js`, `trails.js` |
| Change menus and controls | `main.js`, `menus.js`, `hud.js`, `icons.js` and the CSS files |
| Compose a loop or effect | `sound.js` |

The camera tracks the ground grade independently of jumps. Each animated skater casts a shadow onto the course using a small silhouette texture. The renderer applies edge smoothing and a color grade before drawing the HUD. If frame times stay above 33 ms at minimum render resolution, it skips that last effects pass until performance recovers.

Work on separate branches and keep generated files in `dist/` out of commits. For simultaneous work, one person can tune `run.js` and `test/run.test.js` while the other edits a location module. Coordinates use metres with positive course distance pointing down the negative Z axis.

The simulation tests play both story routes, exercise all four pickup conditions, check that idle input loses, and cover scoring, wheelies, park goals, race lines, steering latency, pipe geometry and free skate turns. After changing visuals or input, also test on a real WebGL canvas. Check one race, pause and resume, try touch controls, and reload to confirm the save.
