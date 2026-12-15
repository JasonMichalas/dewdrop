# DEWDROP • Brass Run

[Play in your browser](https://jasonmichalas.github.io/dewdrop/) · [Alternate host](https://dewdrop-brass-run.nicecourt64.chatgpt.site/)

![Pip waiting for the first drop](preview.jpg)

## Race the Foundry Circuit

Select **Brass Run**. Hold **W** to accelerate and **E** to roll dew, board the leaf, wind the watch and enter the climb. Steer with **A / D**, brake or reverse with **S**, sprint with **Shift** and jump with **Space**. Touch players can hold the on-screen forward and interaction buttons, then steer or tap jump.

Collect the 12 brass seals. Each one boosts speed for 1.15 seconds and subtracts 1.5 seconds from the result. Dodge moving barriers or jump over the striped hurdles. A collision costs two seconds plus the time lost slowing down. Reach the checkered arch at the sunflower summit.

**Times** opens personal history and the global top 50. Try **Watch 11.65s** to see a complete automated input replay. The replay has 29.65 seconds of racing, all 12 seals and zero strikes. It cannot post a time.

## Explore

Free Ride lets you take a slower trip. Roll three drops to bring the flowers into bloom. Drag to move the camera. **F** brings the camera closer, **V** starts the tour, **B** toggles audio, **H** hides the controls, and **R** restarts. Landscape works best.

## Scores and storage

History and the personal best stay in browser storage. Reset or leave a race after the start to record a DNF. Clearing site data clears that history. Each host has separate local storage.

Choose **Submit replay** on a finish screen to send an anonymous random ID and game inputs for validation. The server simulates the course and keeps the best result per ID, storing a digest of the ID, a generated callsign, adjusted time, seal count and update time. The shared leaderboard shows the top 50. It is a casual competition. Replay checks cannot distinguish automated controls from human inputs.

## Development

Open index.html directly, or rebuild it with Node.js using `npm ci` and `node build.cjs`. The distributable includes Three.js and all game assets. Game geometry, shaders, music and effects are generated in code. The optional leaderboard uses a separate Worker with a D1 database. Its source and SQL migration are under leaderboard. Set the board endpoint in game.js before rebuilding if running your own service.

Three.js is distributed under the MIT license. See THREE-LICENSE.txt.

