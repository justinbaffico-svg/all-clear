# ALL CLEAR

*Clear glass shows you the railway. Fogged glass shows you what is using it.*

Greenlit from nine pitches. Frame, levers and "obedience is the trap" from **The Interlock** (Gemini Neon). Wiping fogged glass with a thumb, and too much breath, from **Second Breath** (Opus 5.6). The idea that the record you keep hides the truth from **Tare Weight** (Gemini Carbon).

SPOILERS BELOW.

## Premise
Harrow Moss signal box, on a moorland branch line, 23:00 to 04:00. No train has run for twelve years. You are the signaller on duty. "Faults" come down the line from the closed tunnel as lamps on the diagram. The manual says: never let a fault reach Town. Turn every fault into Spur 3, which runs down under the box, and shut the gate on it.

## What is really happening
You are Signaller E. Aldous. On the last night of the line the relief never came. You stayed at your post, and you are still there. You are the ghost.

The faults are living people walking the line with lanterns. Each came looking for the one before. You have been locking them under the floor. They are cold and frightened but alive.

The dead cannot see the living, except through breath. That is why figures appear only in fogged glass. None of the breath on the glass was ever yours. The voice on the telephone, Control, is the box itself, repeating your old orders. The phone wire is cut.

"Relief" is the pun the game rests on. They came to relieve you.

## The rule of the glass
- **Clear glass** shows the signal arm and the points lamp: whether the machinery really did what the lever says. It also keeps a figure from coming closer.
- **Fogged glass** shows figures: tall, dark, blurred, with one pale light (a lantern, which reads as an eye).
- Fog always returns, faster for each person under the floor, and from the bottom of the pane upward.

## Levers
| No. | Name | Normal | Pulled | Interlocking |
| --- | --- | --- | --- | --- |
| 1 | HOME (red) | danger, holds the fault | clear, lets it pass | needs 2 pulled; for the Spur road needs 4 pulled; for the Town road needs 5 pulled |
| 2 | LOCK (blue) | points free | points locked | cannot move while 1 is pulled |
| 3 | POINTS (black) | to Town | to Spur 3 | cannot move while 2 is pulled |
| 4 | SPUR GATE (brown) | shut | open | cannot move while 1 is pulled |
| 5 | CROSSING (green) | shut | open | sealed by order until 04:00 |
| 6 | ALL CLEAR (white) | | | locked until 04:00 |

To ground a fault: 3, 2, 4, 1. When it is in the Spur: 1 back, 4 back. Then 2 and 3 back.

## Movement
TUNNEL, BANK, (signal 1), JUNCTION, then SPUR or TOWN. A fault held at signal 1 watches the box. If the glass fogs over, it comes to the window. If it is held too long, it walks past the signal on whichever road is set.

## Night
| Time | Beat |
| --- | --- |
| 23:00 | Phone, glass, bell, prove the levers |
| 00:00 | Fault 1. Slow. Everything works as the manual says |
| 01:00 | Fault 2. Answer the bell. Afterward, a handprint low on the glass, and two knocks under the floor |
| 02:00 | Fault 3. Bank and junction lamps are dead, so use the fog. The signal arm sticks, so check through clear glass. The hatch behind you rattles: turn round and bolt it |
| 03:00 | Faults 4 and 5, close together. The lamp gutters. The last one rings five beats, a code struck out on the card |
| 04:00 | Control: throw lever six and go home. The seal on five has cracked. Written in the fog: NOT YOUR BREATH |

## Endings
- **All Clear.** Throw six. The door opens on 23:00. The five stay below. The night starts again.
- **Relieved.** Unbolt the hatch. Open gate 4 and crossing 5, points to Town, lock, signal 1 clear. Five lamps go home one by one. Five knocks at the door. Dawn. "Signaller Aldous? I've come to relieve you."
- **Failure** (a fault reaches Town, or reaches the glass) restarts the hour: "No. That is not how the night went." On a second playing you understand what nearly happened: someone nearly got help.
- **Second shift.** After any ending, a new game translates the bells and knocks in the captions. "Two beats" becomes "Hello, the box!"

## Tone
Quiet, exact, procedural. No gore, no jump-scare spam, no strobing. British railway plainness. Every frightening thing has a kind explanation that is worse.

---

# Production contracts

Plain ES modules, three.js r180 in `vendor/`, no bundler, no runtime network calls. Target: 60 fps on a mid-range phone, under 12 MB total download.

## Look
Lonely, tactile, painterly realism. Two lights only: tungsten amber inside (#ffb45e family) against blue-green night (#0b1a22, #1f3b45, #6f97a0). Worn cream and dark green paint, oiled steel, chipped enamel, brass, damp timber. Think of a late-1970s television ghost story shot on film.

## Coordinates (three.js: x right, y up, -z forward, metres)
The camera never moves. It stands at (0, 1.55, 0) and only turns between FRONT (-z) and BACK (+z). Because of that the room is pre-rendered.

Portrait phones see about 46 degrees across by 84 degrees tall. Everything needed for play on the front wall sits within x = +/-0.60. Landscape sees about 100 by 62 degrees.

| Thing | Place |
| --- | --- |
| Window wall | plane z = -1.6. Glass from y 1.25 to 2.20, x -1.35 to 1.35. Mullions 0.05 wide at x = -0.66 and x = 0.66, so the centre pane is 1.27 wide |
| Sill | y = 1.22, from the wall out to z = -1.35 |
| Telephone | black bakelite, on the sill, centred x = -0.40 |
| Block bell | small wooden case with a brass plunger on top, on the sill, centred x = 0.40, plunger top y = 1.36 |
| Code card | small pinned card on the case front or sill edge, centred x = 0.12, y = 1.17 |
| Lever frame | iron quadrant casting along z = -1.10, x +/-0.45, top at y = 0.22 |
| Levers | six, x = -0.3375, -0.2025, -0.0675, 0.0675, 0.2025, 0.3375. Pivot y = 0.20, z = -1.10, length 0.85 to the handle tip |
| Diagram board | separate object, 1.16 wide by 0.50 tall, centre (0, 2.50, -1.45). Not in the pre-render |
| Lamp | pendant with an enamel shade, hung at about (0.0, 2.75, 0.35), just out of the front view |
| Back wall | z = +2.0. Door centred x = 0.45. Desk with the open register at x = -0.55, y = 0.80. Clock above the desk. Pot stove far left. Oilskin coat on a hook |
| Hatch | trapdoor in the floor, centred (0.0, 0, 1.25), 0.70 by 0.60, iron ring, sliding bolt on the near edge |
