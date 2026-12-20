# On the Brink

[**Play in your browser**](https://xmo101.github.io/onthebrink/)

A single-player, 3D inline skating game inspired by *Brink!* (1998). Skate to cover an $800 mortgage shortfall, decide whether to take a sponsorship and try to beat your best line. The riders, courses, dialogue, soundtrack and art are original. The story takes liberties with the film for gameplay.

## Play

Use a browser with WebGL 2 and hardware acceleration. Press **Enter** to start a **Free Session** at Venice Skate Park. No clock, collectibles or speed bonuses. To try a line again, tap **L** on flat ground to save your approach. **R** returns you to that spot with the same heading, speed and stride. **Shift + R** clears the start. The marker lasts for this session.

### First line

Hold **W** to push toward the first ramp. Hold **Space** as you reach the ramp, then release just before the lip. In the air, tap **Z** and hold **X** to tuck a grab into the spin. Stay straight to land on the center rail and tap **C** to switch to a Makio. Steer right to hop off, or hold **Space** while steering right and release for a longer transfer.

Tap a trick on the flat for a quick hop. Hold **Shift** before landing to keep your combo going in a wheelie. Release it to bank your points before the balance meter runs out. Tap **H** to hide the display and drag the camera to check your line from the side.

### Controls

| Action | Keyboard and mouse | Standard controller |
| --- | --- | --- |
| Steer | ← → or A D | Left stick |
| Push and brake | ↑ ↓ or W S | RT and LT |
| Crouch and jump | Hold Space and release | Hold A and release |
| Spin, grab and flip | Z, X and C | X, Y and B |
| Stale grab or rocket air | Steer left or right as you grab | Steer left or right as you grab |
| Link a combo | Hold Shift or V | Hold LB |
| Mark a start in Free Session | L | Click left stick |
| Retry | R | Click right stick |
| Orbit and look back | Drag and Q | Right stick and RB |
| Toggle HUD | H | View |
| Pause and resume | Esc or P | Start |
| Toggle audio and fullscreen | M and F | Menu controls |
| Navigate menus | Arrow keys, Enter, Esc | D-pad, A, B |

On a touchscreen, hold the lightning bolt to push and slide your thumb sideways to steer. Drag the open part of the screen to look around. In Free Session, pause for **Set start here** and **Back to start**. Landscape mode gives your thumbs more room.

### Other modes

**Park Jam** gives you 75 seconds to find all five golden paws and score 12,000. Each paw is worth 1,000. The map shows the ramps, rails and remaining paws. In the jam, chain a rail or ramp with three different moves for a Soul Rush. Repeating a line reduces its value.

**Downhill Run** takes you down Sundown Grade, a 1.4 km descent to the pier. You have 80 seconds. Link the opening kicker to the ledge, cross the rooftops or skate the banked gully. At the canal you can jump the water, grind a rail across or take a bridge. Both downhill courses have named gaps that pay out when you clear them.

**More Spots** opens the practice courses, including the boardwalk and halfpipe. In Venice Beach free skate, tap **R** to turn around. Pause and choose **End run** to finish.

**Story Mode** starts with the same hill as Downhill Run. In a race, skate close behind a rival to draft, then pull out to pass.

| Chapter | Challenge | Prize |
| --- | --- | --- |
| Venice Beach | Skate the hill down to the pier in 90 seconds, grinding two rails and earning 5,000 points on the way | $100 |
| Pacific High | Beat both X-Bladz racers down the hillside campus, from the front steps to the gym | $100 |
| Canyon Road | With Pup ’n’ Suds, clear six gravel patches. With X-Bladz, finish within 28 seconds. | $200 |
| Sunset Vert | Match four crew calls and earn 12,000 points in 45 seconds. Your last jump counts. | $400 |

The two downhills and the halfpipe use the force model in `physics.js`. On the halfpipe, press **Space** as you climb the wall to pump through the curve and pop off the lip.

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

The simulation splits each display frame into steps of at most 1/120 second and runs without a canvas. Three.js renders the terrain and animated riders. Web Audio synthesizes wheel, rail, wind and landing sounds as you skate. Music plays in the menus and results. The renderer and simulation share course dimensions so changes to rails, ramps and obstacles stay in sync.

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
| Change menus and controls | `main.js`, `gamepad.js`, `menus.js`, `hud.js`, `icons.js` and the CSS files |
| Compose a loop or effect | `sound.js` |

The camera tracks the ground grade independently of jumps. Each animated skater casts a shadow onto the course using a small silhouette texture. The renderer applies edge smoothing and a color grade before drawing the HUD. If frame times stay above 33 ms at minimum render resolution, it skips that last effects pass until performance recovers.

Work on separate branches and keep generated files in `dist/` out of commits. For simultaneous work, one person can tune `run.js` and `test/run.test.js` while the other edits a location module. Coordinates use metres with positive course distance pointing down the negative Z axis.

The simulation tests play both story routes, exercise all four pickup conditions, check that idle input loses, and cover scoring, wheelies, park goals, race lines, steering latency, pipe geometry and free skate turns. After changing visuals or input, also test on a real WebGL canvas. Check one race, pause and resume, try touch controls, and reload to confirm the save.
