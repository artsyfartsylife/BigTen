# BIG TEN

A calm number-pair game for iPhone (add it to your home screen from Safari).

Tap two numbers that are the same or add up to 10. They have to touch across, up and down, or diagonally with only cleared numbers between them, or run from the end of one row to the start of the next. Clear a whole row and it slides away. Stuck? The plus copies the numbers left onto the bottom (5 per stage), and Shuffle mixes them up (2 per stage). Hints are free. Reach the points goal to win the stage.

Easy, Medium and Hard. Medium opens after 3 Easy wins, Hard after 3 Medium wins.

## Credits

Piano sounds: Salamander Grand Piano by Alexander Holm, used under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The notes in `sounds/` are a few recorded notes from it, trimmed and saved as MP3. The music is written for BIG TEN.

## Dev

- `node test/rules.test.mjs` rules
- `JSDOM_FROM=/path/to/node_modules/x.js node test/ui.smoke.mjs` plays through the screen code
- `node tools/sim.mjs` how many points rounds reach (to set stage goals)
- `python3 tools/make-icons.py icons` icons
