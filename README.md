# Khayyal · خيّال

A 3D browser game set in Cairo: swing over the streets, fight, drive a microbus shift, play street football, sit at the ahwa.

## Play

You need [Node.js](https://nodejs.org) 20.11 or newer, a computer with a real graphics chip, and Chrome or Edge.

1. Get the files: green **Code** button, **Download ZIP**, then unzip. Or `git clone` this repo.
2. Open a terminal in the folder and run `node serve.mjs`
3. Open http://127.0.0.1:8790 (the first load takes a little while)

There is nothing to install or build. Stop the game with Ctrl + C in the terminal.

## Keys

| Key | What it does |
|---|---|
| W A S D, Shift | Walk, run |
| Space, twice | Jump, flip |
| E | Swing |
| R | Zip / yank |
| J or click, K | Punch, kick |
| L | Dodge |
| F | Hero landing |
| H | Call the horse |
| G | Use, buy, sit, start |
| B | City map with every place on it |
| N | Hide or show the small map |
| T, Y | Next time of day, Ramadan on or off |
| C, Q, M | Camera behind, slow motion, sound |

## Characters on their own

`web/characters/bearded-man`: a detailed character kept separate from the game, with a viewer and a `.glb` file. See its README.

## Credits

- The German University in Cairo campus in New Cairo is a fan-made likeness; the game has no affiliation with the university. Its lettering is drawn by the game, not taken from the university's artwork.
- Campus building footprints and layout, the outline of the Platform food court and the names on its kiosks and in the Social Hub: Map data (c) OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright). The outlet names belong to their owners; the signs are plain lettering, not their logos.
- [three.js](https://threejs.org), MIT licence (`node_modules/three/LICENSE`)
- Horse: Poly Pizza, CC0 (`web/horse/LICENSE.txt`)
- Street and wall textures, sky: Poly Haven, CC0 (`web/city/tex/LICENSE.txt`)
- People: MakeHuman and its asset packs, CC0 (`web/city/tex/LICENSE-people.txt`)
- Bearded man: body, suit and boots from MakeHuman and its asset packs, CC0; the face is an imaginary, AI-generated person

The person on the "بتفكر في إيه؟" billboard, the election banners and the small posters is a real person: do not reuse or repost those photos.

Brand names, billboards and product packaging in the game belong to their owners. They are here for private testing only: do not publish or reuse them.

Talabat is a name owned by its owner. The delivery mode uses it for fun, in plain lettering, with no affiliation or endorsement.
