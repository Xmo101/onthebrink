# On the Brink

[**Play in your browser**](https://xmo101.github.io/onthebrink/)

A single-player, 3D inline skating game inspired by *Brink!* (1998). Skate to cover an $800 mortgage shortfall, decide whether to take a sponsorship and try to beat your best line. The riders, courses, dialogue, soundtrack and art are original. The story takes liberties with the film for gameplay.

## Play

Use a browser with WebGL 2 and hardware acceleration. A desktop keyboard or a phone in landscape works best. Choose **Story Mode** for the campaign or **Free Skate** to jump straight into any spot. The boardwalk and halfpipe are endless in Free Skate. To finish a session and save a best score, pause and select **End run**.

| Action | Keyboard |
| --- | --- |
| Steer | ← → or A D |
| Accelerate and brake | ↑ ↓ or W S |
| Jump or pump before a ramp lip | Space |
| Spin, grab and flip | Z, X and C |
| Stale grab or rocket air | Steer left or right while tapping X |
| Turn around on the beach in Free Skate | R |
| Pause and resume | Esc or P |
| Toggle audio and fullscreen | M and F |
| Navigate menus | Arrow keys, Enter, Esc |

On touchscreens, hold the lightning bolt to accelerate. Touch controls accept simultaneous presses.

### First line

Roll straight up the first beach ramp. Tap **Z** at takeoff, then **X** when the spin finishes. Line up with the rail on the way down and let your skates lock on. Press **Space** to hop off the rail and tap **C**. The landing banks the points. Different moves multiply the score and quick consecutive landings build a streak.

| Chapter | Challenge | Prize |
| --- | --- | --- |
| Venice Beach | Land a grind and earn 1,800 points | $100 |
| Pacific High | Beat the X-Bladz racer through the halls | $100 |
| Canyon Road | With Pup ’n’ Suds, clear six gravel patches. With X-Bladz, finish within 33 seconds. | $200 |
| Sunset Vert | Earn 7,500 points in 60 seconds. Your final landing counts. | $400 |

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

The simulation uses fixed 1/120-second steps and runs without a canvas. Three.js renders the terrain and animated riders. Web Audio synthesizes the music and skate sounds. The renderer and simulation share course dimensions so changes to rails, ramps and obstacles stay in sync.

| Change | Files in `src/` |
| --- | --- |
| Tune speed, collisions, tricks and scoring | `run.js` |
| Edit courses, payouts, events and tape clues | `courses.js` |
| Build one location | `boardwalk.js`, `school.js`, `canyon.js` or `vert.js` |
| Adjust scenery and rideable objects | `scenery.js`, `props.js` |
| Change the camera, lighting and effects | `world.js` |
| Work on poses, gear and riders | `skater.js` |
| Change menus and controls | `main.js`, `menus.js`, `hud.js`, `icons.js` and the CSS files |
| Compose a loop or effect | `sound.js` |

Work on separate branches and keep generated files in `dist/` out of commits. For simultaneous work, one person can tune `run.js` and `test/run.test.js` while the other edits a location module. Coordinates use metres with positive course distance pointing down the negative Z axis.

The simulation tests play both story routes, exercise all four pickup conditions, check that idle input loses, and cover scoring, repeat moves, pipe geometry and free skate turns. After changing visuals or input, also test on a real WebGL canvas. Check one race, pause and resume, try touch controls, and reload to confirm the save.
