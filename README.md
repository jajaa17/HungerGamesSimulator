# The Hunger Games Simulator

A book-accurate, browser-based Hunger Games **story generator**. Cast your tributes, watch the Reaping and the Chariot parade, then let the arena tell the story: Careers hunt in packs, underdogs hide, trap and forage, sponsors send silver parachutes, the Gamemakers unleash fire and muttations, and every death fires the cannon. Each night the fallen appear in the sky.

**Play it:** https://jajaa17.github.io/HungerGamesSimulator/

## Features
- **Presets:** the 50th (all 48 tributes of the Second Quarter Quell), 74th and 75th Games with movie portraits, plus Custom.
- **Editable roster:** names, genders, districts, Career status, skill set and portrait image URL for every tribute. Randomize names and portraits (original, not canon) with one click.
- **Fated Victor(s):** optionally pick one or two tributes the story bends toward. Leave it empty for a fully random outcome.
- **Before the Games:** Reaping, Tribute Parade (with music), Training Center bonding, mentors, rivalries, private-session scores and Caesar Flickerman interviews. These feed alliances, rivalries and sponsors in the arena.
- **The arena engine:** health, hunger, thirst, morale, weapons, supplies and alliances tracked for every tribute. Alliances last until a betrayal or a death ends them. Feasts, sponsor gifts, the 74th rule change, defiance and President Snow's revenge.
- **Hazards and muttations** from the 10th, 50th, 74th and 75th Games, plus original new mutts for future Games.
- **Audio:** cannon on every death (queued so each one is heard), Fallen Tributes music during the nightly sky ceremony, parade music during the chariots. Master mute and volume.
- **Epilogue:** a first-person account by the Victor that names every fallen tribute and how they died, Snow's retribution, kill leaderboard, placements and the Gamemaker log.
- **Chronicle mode:** a saved timeline (in your browser) from the 50th or the 76th Games to the 100th Quarter Quell. Play or skip each year, watch your victors become mentors, outlive President Snow, and, in rare timelines (or when you force it), raise the Mockingjay.

## Develop
```bash
npm install
npm run dev     # local dev server
npm test        # engine tests (victors, deaths, cannons, chronicle)
npm run build   # production build in dist/
```

Audio lives in `public/assets/audio/`: `cannon.mp3` (trimmed from the uploaded "tribute fallen" sound effect, whose original is kept alongside), `fallen-tributes-music.mp3` and `chariot-parade-music.mp3`.

A fan project. The Hunger Games and its characters belong to Suzanne Collins and Lionsgate. Preset portraits link to The Hunger Games Wiki.
