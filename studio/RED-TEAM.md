# RED TEAM: ALL CLEAR

Reviewed one-handed on a phone, and after every ghost story from Dickens's *The Signalman* to *The Others*. Ranked by damage.

## 1. Fixed camera and portrait touch zones break on a phone
The camera at `(0, 1.55, 0)` only yaws `FRONT (-z)` or `BACK (+z)`. By simple trig, the hatch at `(0, 0, 1.25)` sits `45°–58.5°` below horizon—100% off-screen in portrait (`±42°` vertical FOV) and landscape (`±31°`), hiding its bolt at `02:00`. Landscape also clips the diagram board (`+25.8°` to `+39.6°`). In portrait, six levers (`13.5 cm` pitch) crowd below `y = 1.25` glass behind the `y = 1.36` bell plunger, colliding with low fog-wipes, while the `1.4 m` code card shrinks to an unreadable 28 px smudge.

**Fix:** Lock to portrait with a two-stop vertical pitch (`0°` window/diagram, `-30°` levers/hatch) and tap-to-zoom cards.

## 2. The fog rule contradicts itself and hides the horror
- **Good play erases the ghosts:** Clear glass hides figures *and* halts them, turning diligent wiping into blind screen-scrubbing.
- **Contradictory timers:** Clear glass supposedly holds figures back, yet a fault held too long at Signal 1 walks past to Town through spotless glass.
- **Broken breath physics:** If no breath is yours and fog rises from captives below, why does glass fog at `23:00–00:00` with Spur 3 empty? And how do captives under a bolted hatch leave an upstairs handprint (`01:00`) or write `NOT YOUR BREATH` (`04:00`)?

**Fix:** Keep the inside pane clear until Fault 1 is trapped (cutting the handprint and `NOT YOUR BREATH` so players notice they don't breathe), while giving each walker an exterior breath-plume visible on clear glass that pulses faster before passing Signal 1.

## 3. Single-route switching turns levers into 40-drag homework
Crossing `5` is sealed until `04:00`, forcing every fault into Spur 3. One-destination routing is data entry, not a puzzle. Worse, interlocking never requires resetting `2 (LOCK)` or `3 (POINTS)` between faults: either four levers sit dead after `00:00`, or players repeat forty arbitrary `3-2-4-1` / `1-4-2-3` drags across five slow crawls.

**Fix:** Cut five faults to three escalations (`00:00` clean, `02:00` dead lamps/stuck arm, `03:00` double arrival) and mechanically lock the block-bell plunger unless levers `1–4` stand Normal.

## 4. "Relieved" is unfindable moon-logic with broken track logic
At `04:00`, the board is empty, Control says to pull unlocked title lever `6 (ALL CLEAR)`, and the hatch has been behind you since `02:00`. Expecting normal players to ignore `6`, turn `180°`, unbolt a floor hatch, turn back, and set `4, 5, 3-Normal, 2, 1` for an empty track ensures <5% discovery. It also breaks railway logic: an indoor hatch does nothing if five lamps leave by rail; `3` Normal ("to Town") disconnects `SPUR`; and `1 (HOME)` governs incoming `BANK` traffic, not Spur exits.

**Fix:** Rattle the hatch at `04:00` until unbolted so voices below ask for the Spur gate and crossing, then fire `Relieved` once `4` and cracked `5` are pulled (dropping `1`, `2`, `3`).

## 5. Veterans clock the twist immediately, then get railroaded
"No train has run for twelve years. You are the signaller on duty." Genre fans instantly clock *I am dead at my post*, and caging electrical "faults" behind a cellar gate fails railway sense. Once `01:00`'s knocks confirm people below, sparing Fault 2 triggers *"No. That is not how the night went"* and rewinds—forcing kidnapping (while muddling live night vs. memory), capped by blunt `NOT YOUR BREATH` skywriting.

**Fix:** Withhold the twelve-year closure—brief incoming lamps as runaway quarry wagons rolling into Spur 3's catch-siding (real British practice, so players willingly protect Town)—and reveal the 12-year gap late in the unused back-desk register.

## 6. Cold jargon and 23:00–00:00 dead air bounce phone players
"Prove the levers," block bells, and Normal/Pulled jargon land cold before any dread exists, followed by a slow, snag-free `00:00` crawl where mobile players quit.

**Fix:** Cut `23:00` and start at `00:00` with the bell ringing and Fault 1 descending the bank, coached live by phone.

## 7. "Second shift" translates pleas while forcing identical cruelty
Most players pull `6` first, starting `Second shift` where bells read *"Hello, the box!"*—yet sparing a pleading walker still rewinds, forcing a 15-minute repeat of all kidnappings just to retry `04:00`.

**Fix:** On `Second shift`, let clearing any translated walker toward Town crack `5` early and jump straight to `04:00` instead of rewinding.

## Three Cheap Additions for Maximum Dread
1. **Empty reflection in wiped glass:** Sample the pre-rendered `BACK` texture at 8% amber opacity inside wiped regions—coat hook, stove, door, and empty air at the levers. Three lines of GLSL, zero assets.
2. **Voices up the cut phone conduit:** Lifting the handset unprompted plays faint, low-passed shivering and whispers (*"Stay close, someone's upstairs—the lever moved"*) rising up the severed floor conduit. One 80 KB loop.
3. **Human pushback on Lever 4:** After two captives, dragging `4 (SPUR GATE)` shut hits soft resistance halfway and pushes slightly against your thumb before closing—someone below bracing the gate for the friend behind them. Ten lines of drag math.
