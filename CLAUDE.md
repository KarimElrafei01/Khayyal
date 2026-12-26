# Khayyal: working rules

A 3D superhero game set in Cairo that runs in the browser. Three.js, plain ES modules, no build step. The Veyrox name on the hero is for fun: the game is not about the business.

For anything visual, also load the `threejs-realism` skill (`.claude/skills/threejs-realism`).

To build or refine a face from videos or pictures, load `face-from-references` (`.claude/skills/face-from-references`). Finished characters that are not in the game live in `web/characters/`.

## Product direction

- Movement is the heart of the game. Order of importance: 60 fps, light cables (swing and zip), a city that reacts, opponents that fight back, then small challenges.
- No story missions for now. New features are street life you can join in: the microbus station, the ahwa, football, the wedding, the shop.
- Keep it Egyptian and specific. Collect real references before modelling a place, a vehicle or a product.
- Different neighbourhoods must look different. When the city grows, keep the old buildings, shops and textures that already worked.
- When asked to leave something as is, leave its rules and code alone and change only what was named.

## Look

- No blocky, cheap or toy-looking models. This is the most common reason work gets rejected.
- Hero: muscular but athletic, with a clear waist. No lumpy waist, and no back that is too wide for it. No scarf.
- Use Sculta for solid, high-detail parts when it does not take drastically longer. Use plain Three.js code for the rest. Model once, then animate in Three.js.
- Streets and ground need as much texture and detail as the buildings.
- Water has to move like water: river, fountain and car wash.
- People: long dresses and galabeyas keep the straight round 2 cut. Not every woman wears a hijab, especially in New Cairo.
- Parked motorbikes have no rider on them.
- Show finished models, and look at real frames before calling anything done.

## Controls and camera

- The default is a third-person camera behind the hero.
- Dragging the camera never changes the direction he moves in. When he turns or reverses, the camera follows.
- A flip ends in a normal landing. The hero landing happens only with F.
- Space, Space, K is the leg-lock finisher.
- Moves should feel quick.
- The hero must not sink into roofs or get trapped between walls. Check collisions on everything new.

## Interaction

- Mark the place where something can be used with a glowing spot on the floor. Standing in it starts or offers the interaction.
- If something only works under conditions (time of day, Ramadan, reputation), say so on screen or on its map card.
- Every key that matters has a visible button in the bottom bar, showing on or off where that applies.
- New places get a pin on the city map (B), with Arabic and English names.

## Sound

- Voice lines are recorded by the owner. Supply the list of lines; do not generate them.
- Sound effects and music come from free libraries, with licences checked and credited. They go in only after the owner has listened and picked.
- No sound that is repetitive, robotic or like piano tones (the first horse gallop was rejected for that).
- For voice edits: shorten the pauses and stretch vowels when asked, without speeding up the voice.

## Performance

- The goal is 60 fps on an M1 Mac. Optimise without losing quality or resolution.
- Measure before and after, standing, walking and turning. Report the slowest frame as well as the average.
- Flicker is a bug to trace to its cause, not to hide.

## Code

- A feature lives in `web/mods/<name>.js`, with its parts in `web/mods/<name>/`. Add it to `MOD_DEFAULT` in `web/game.js`; `zeffa` stays last.
- `web/town-ready/` is the city players get. `web/town-next/` is staging (`?town&at=next&mods=<list>`) and `web/town/` is the working copy (`?town&mods=<list>`).
- Everything outside the town folders (`web/mods`, `web/game.js`, `web/parts`, `web/people*`, `web/voice`) is shared by all of them, so an edit there is live at once.
- City change: edit in `town-next`, run `node --check`, test in the browser, then copy to `town-ready` and `town`, and test the plain link again.
- Yaw 0 faces +z. `st.base` is the height of the surface under the hero; `st.y` is his height above it.
- Run it with `node serve.mjs`.

## Working together

- Delegate separate tasks to Sonnet agents when that is faster: one feature per agent, and never two agents in `web/game.js`. Check their results yourself, and look for dropped connections.
- Save pictures during the work, not only at the end, with before and after side by side.
- Give progress updates, and explain 3D terms in plain words.
- Get a script or a plan approved first when asked to. A question gets an answer, not a change.
- Say plainly what was tested, what was not, and which flaws remain.
- Before clearing files to save space, check what depends on them, and ask before deleting anything you did not create.

## Testing

- Test with real key presses and clicks, on the link players use.
- Make slow test runs quicker by splitting them into independent parts, but do not skip checks. Run only one browser test on the graphics chip at a time, or the timings mean nothing.
- Before sharing a copy, unpack it somewhere new, run it there, and check for missing files.

## Publishing

- This repo is public. Never commit passwords, keys, email addresses, private folder paths or original photo files.
- Commit and push only when asked, using the account's GitHub no-reply address.
- The photos on the billboard, banners and posters show a real person: do not reuse, alter or repost them.
- Brand names, adverts and packaging belong to their owners. Credit every outside asset and its licence in `README.md`.

## Videos made from the game or its models

- Always deliver a compressed `<name>-share.mp4` beside the full-quality file, encoded from the original frames.
- Direct it like a filmed ad: varied angles, camera moves and easing, with an opening shot that shows the place and not one small object.
- Check hands, held objects and contact frame by frame.

## Known issue

- Ramadan mode empties the streets before sunset and also hides people at their posts (cashier, baristas, petrol station crowd). See `emptyStreets` in `web/mods/leil/ramadan.js`. Only people out walking should disappear.
