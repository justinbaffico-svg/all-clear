# All Clear

A short horror game for phones and desktop browsers. One night, one railway signal box, six levers and a window that keeps fogging over.

*Clear glass shows you the railway. Fogged glass shows you what is using it.*

**Play:** https://allclear.baffico.me

![The title written in fog, a figure at the window, and the hatch behind you](docs/phone.jpg)

About 15 minutes. Best in the dark, with headphones. There are three endings. No accounts, no tracking, no server. It keeps working offline after the first visit.

## Controls

| Action | Touch | Mouse and keyboard |
| --- | --- | --- |
| Wipe the glass | Drag across it | Drag, or `W` |
| Pull or put back a lever | Drag it, or tap it | Drag, click, or `1` to `6` |
| Answer the bell | Tap the brass plunger | Click, or `B` |
| Telephone | Tap it, then tap to continue | Click, or `Space` |
| Turn round | Round button, or swipe on the wall | Button, or `T` |
| Read the instruction card | Tap the card on the sill | Click, or `C` |
| Read the register | Tap the book behind you | Click, or `R` |
| Pause and settings | Pause button | `Esc` |

Every sound has a caption, so it can be played on mute. Settings include a slower night, reduced motion and hints. Nothing flashes.

## Run it

Needs Node 22 or newer. There is nothing to install.

```sh
npm start        # http://localhost:5180
npm run phone    # also prints an address for phones on the same Wi-Fi
npm run preview  # the production build, with offline support
```

## Test it

```sh
npm test
```

`tests/rules.mjs` checks the railway and the fog in Node. `tests/play.mjs` has a bot play whole nights by touching the screen, to all three endings and one failure. `tests/web.mjs` checks layout, saving, offline play and Safari's engine. The browser tests need Playwright; set `PLAYWRIGHT_CORE` to its folder if it is not found.

## Deploy it

`npm run deploy` builds `dist/` and publishes it with Wrangler as a static Cloudflare Worker. The address is set in `wrangler.jsonc`.

## How it works

| Path | What it does |
| --- | --- |
| `src/sim.js` | Levers, interlocking and movement on the line. No graphics |
| `src/fog.js` | The condensation: wiping, drips, refogging and finger writing |
| `src/view.js` | The room, the night outside and the wet glass shader |
| `src/night.js` | The director: each hour, the telephone and the endings |
| `src/story.js` | Every word in the game (spoilers) |
| `src/audio.js` | All sound and music, synthesised in the browser |

You stand in one place and only turn, so the room is path traced in Blender and shown as six pictures around the camera. The levers, diagram, fog, rain, signal and figures are live.

## Who made it

Directed by Justin Baffico. Written by a small writers' room of AI models: Gemini Neon, Gemini Carbon and Claude Opus 5.6 pitched nine concepts, and the game combines one from each. Claude Opus 5.6 wrote the game and its sound. GPT-6.3 Astra made the paintings and the room. The pitches, script and the red-team review are in [`studio/`](studio), and they give everything away.

## Licence

MIT, see [LICENSE](LICENSE). Third-party parts keep their own licences: three.js (MIT, `vendor/`), Cabin Condensed (SIL OFL) and Homemade Apple (Apache 2.0) in `assets/fonts/`, and the material sources listed in [`art/CREDITS.md`](art/CREDITS.md).
