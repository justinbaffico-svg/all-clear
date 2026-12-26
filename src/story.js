// Every word in the game. Written in the writers' room (studio/SCRIPT.md) and trimmed in play.
// Each line on the first shift is true. The second shift translates.

export const PHONE = {
  intro: ['Harrow Moss. Control here. Clock is at eleven.', 'Nothing booked on the branch tonight. If it moves, it is a fault.', 'Wipe your front glass. Keep a clear view of the Home arm.'],
  prove: ['Now prove your frame. Three, two, four, one.', 'Then put them back. One, four, two, three.'],
  orders: ['Any fault out of the tunnel goes straight into Spur 3.', 'Shut the gate behind it. Nothing reaches Town.', 'Stay on your frame till relief. Control out.'],
  1: ['Harrow Moss. Midnight. The tunnel circuit throws stray lamps in wet weather.', 'Treat any unbooked movement as a fault on the line.', 'Set for Spur 3, lock, open the gate, clear the Home. Three, two, four, one.'],
  2: ['Harrow Moss. One o’clock. Mist comes up fast off the moss at this hour.', 'A fault held at the signal will come to a fogged window. Keep it wiped.', 'If the bell speaks, answer it. Same number of beats.', 'Timber works in the frost. Pay no mind to sounds under the deck.'],
  3: ['Harrow Moss. Two o’clock. Bank and junction lamps fail in hard frost.', 'You will not see it on the diagram. You will see it in the fog.', 'The Home arm sticks in this cold. Check it through clean glass.', 'Keep the hatch behind you bolted. Draughts get up under the frame.'],
  4: ['Harrow Moss. Three o’clock. Expect two together when damp gets in the relays.', 'The old five-beat code is withdrawn. Do not acknowledge it.', 'Ground them both. One at a time. Hold the frame.'],
  5: ['Harrow Moss. Four o’clock. Your turn is finished.', 'Pull lever six, All Clear, and close the box.', 'Book off and go home, Aldous.'],
  rescue1: ['Harrow Moss. You are working off the card.', 'Keep the hatch bolted and Spur gate shut.', 'Pull lever six. Do not depart from orders.'],
  rescue2: ['Signaller Aldous. Five is sealed by district order.', 'No movement is permitted onto the Town road.', 'You are working against regulations. Stop at once.'],
  rescue3: ['Aldous. Do not clear the Home signal. You have no authority.', 'Return lever one to danger. Bolt the floor.', 'Stay at your post. Wait for your relief. Stay at your post.'],
};

export const HOUR = { 0: ['23:00', 'Booked on'], 1: ['00:00', 'First fault'], 2: ['01:00', 'The bell'], 3: ['02:00', 'Lamps out'], 4: ['03:00', 'Two together'], 5: ['04:00', 'Turn end'] };

export const HINT = {
  wipe: 'Drag across the glass to wipe it.', phone: 'The telephone is ringing. Tap it.', lever: 'Pull lever {n}. Drag it down, or tap it.', back: 'Put lever {n} back. Push it up, or tap it.',
  bell: 'Answer the bell. Tap the brass plunger {n}.', turn: 'Turn round.', front: 'Turn back to the frame.', bolt: 'Tap the hatch to bolt it.', unbolt: 'Tap the hatch to draw the bolt.', door: 'Someone is at the door. Tap it.',
  normal: 'Put the frame back to normal.', stuck: 'The lever moved. The arm did not. Put 1 back and pull it again.', gate: 'It is in the Spur. Put 1 back, then shut gate 4.', fog: 'Let the glass fog to see where it is.',
};

// [first shift, second shift]
export const CAPTION = {
  bell1: ['Block bell: one beat. Call attention.', '“Is anyone up there?”'],
  bell2: ['Block bell: two beats. Entering section.', '“Hello, the box!”'],
  bell3: ['Block bell: three beats. Obstruction.', '“Please! Two men are missing up here!”'],
  bell4: ['Block bell: two beats, hurried.', '“Police! Who is working those points?”'],
  bell5: ['Block bell: five beats. Code withdrawn.', '“Edward! It’s Nell! Open the gate, they’re freezing!”'],
  knock1: ['One dry rap under the floorboards.', '“Hallo? You’ve shut the gate on me!”'],
  knock2: ['Two knocks under the floor.', '“Dad’s down here! Let us out!”'],
  knock3: ['Three sharp knocks under the deck.', '“There are three of us! Can you hear?”'],
  knock4: ['Four knocks. They are not timber.', '“Four of us now. She’s stopped shivering.”'],
  knock5: ['Five knocks beneath the frame.', '“Edward. Unbolt the floor.”'],
  hatch: ['Behind you, the hatch rattles. Cold draught from below.', '“This trapdoor gives! Push, it isn’t bolted!”'],
  bolted: ['Bolt home. The rattling stops.', '“No. No, no. He’s bolted it.”'],
  unbolted: ['The bolt draws. Cold air, and quiet.', '“He’s opened it. Get the others up.”'],
  palm: ['A palm print, low on the glass.', '“I can see your lamp! Look at me!”'],
  steps: ['Ballast shifting along the bank.', '“Careful on the sleepers. Keep the lamp low.”'],
  near1: ['It has turned to face the box.', '“There’s a light in there.”'],
  near2: ['It is coming up to the window.', '“I can see the lamp. I can’t see anyone.”'],
  back: ['It has gone back to the line.', '“Lost it. The window’s gone clear.”'],
  overrun: ['It has walked past the signal.', '“I can’t wait out here. I’m going on.”'],
  escape: ['The gate was open. It has come out again.', '“Door’s open! Get back up the line!”'],
  town: ['It is on the Town road.', '“Lights! I can see Town!”'],
  breath: ['Mist on the glass. A great deal of it, for one person.', 'Warm breath, rising from below.'],
  word: ['Writing, on the inside of the glass.', 'Your handwriting.'],
  gutter: ['The lamp gutters.', 'The lamp gutters.'],
  seal: ['The wax on lever five has cracked.', 'The wax on lever five has cracked.'],
  five: ['Five beats. You were told not to answer.', '“He heard me. He heard me!”'],
  braced: ['It will not go home. Something is in the gate.', '“Hold it! Hold it open, she’s right behind me!”'],
  spared: ['', 'You let that one go down to Town.'],
  deadline: ['The line is dead. It hums a little.', 'The wire is cut a yard below the sill.'],
  conduit: ['A dead line. Then, far down it, somebody breathing.', '“Stay close. There’s someone upstairs. The levers move.”'],
  gone: ['A lamp clears the crossing.', '“Keep walking. Don’t look back at it.”'],
};

export const FAIL = {
  town: ['A fault has reached Town.', '“I’m past the crossing! I’ll fetch help!”'],
  glass: ['A fault has reached the glass.', '“Why won’t you open the door? Look at me!”'],
  line: 'No. That is not how the night went.',
};

export const FOGWORD = { 1: 'SO COLD', 2: 'DOWN HERE', 3: 'HEAR US', 4: 'FIVE NOW', 5: 'NOT YOUR BREATH' };

export const CARD = {
  title: 'Harrow Moss Signal Box', sub: 'Special night instructions',
  rules: ['Keep the front glass wiped. Prove the Home arm and points lamp by sight.', 'Answer the block bell at once. Same number of beats.', 'No unbooked movement may pass onto the Town road. Lever 5 is sealed.', 'Ground every fault in Spur 3: pull **3, 2, 4, 1**. When it is in, put back **1, 4, 2, 3**.', 'Keep the hatch bolted at night. Do not leave the box until properly relieved.', 'At 04:00 pull lever 6, All Clear, and close the register.'],
  bells: ['Call attention', 'Entering section', 'Obstruction on bank', 'Line clear'],
  five: 'Relief. Bring them out of Spur 3.', how: ['Draw the hatch bolt behind you', 'Gate 4 open, crossing 5 open', 'Points 3 back, for Town', 'Lock 2, then clear signal 1'], rub: 'Inked out by order',
};

export const BOOK = {
  old: [
    ['12 Nov 1965', '04:00', 'Relieved by N. Bramwell. Frame proved. Road clear. Kettle on hob.', 'E. Aldous'],
    ['14 Nov 1965', '04:00', 'Relieved E. Aldous. Branch closes tonight. Lever 5 to be sealed.', 'N. Bramwell'],
    ['14 Nov 1965', '23:00', 'Booked on. Snow in the cutting. Wire down. Will hold till relief.', 'E. Aldous'],
    ['15 Nov 1965', '09:20', 'Relief was stood down. No one told the box. Keys taken. Oilskin still on hook.', 'R. Halstead'],
    ['10 Nov 1977', '14:30', 'Estates visit. Box empty. Wire cut. Last page dated 14 Nov 1965. The ink is wet.', 'J. Mercer'],
  ],
  tonight: {
    0: 'Booked on. Frame proved. Control confirms line dead. Awaiting relief.', 1: 'Fault 1 from tunnel. Slow on the bank. Grounded in Spur 3. Gate shut.', 2: 'Fault 2. Bell answered. Grounded in Spur 3. Frost knocking under the deck.',
    3: 'Fault 3. Lamps dead. Arm stuck, proved by sight. Spur 3. Hatch bolted.', 4: 'Faults 4 and 5 together. Five beats not acknowledged. Both in Spur 3.', 5: 'Seal on lever 5 cracked. Glass misting fast. Told to give All Clear.',
  },
};

export const FIVE = [['Arthur Oakes', 'hill farmer', 'came up the line after a stray ewe'], ['David Oakes', 'quarry fitter', 'came to find his father'], ['Nora Clegg', 'neighbour', 'came to find them both'], ['Frank Shaw', 'constable', 'came to find all three'], ['Nell Bramwell', 'signaller', 'came because she knew the box']];

export const END = {
  clear: ['Lever six locks home. The frame goes quiet.', 'Every lamp on the diagram dies at once.', 'Under the floor the knocking slows, and stops.', 'You lift the latch to go home.', 'The door opens on wet moor, and night. The clock above the desk says eleven.', 'On the sill, the telephone begins to ring.'],
  relieved: ['{N} down to Town, one behind another.', 'It has been the same night for twelve years. It begins to move.', 'Five quiet knocks at the door.'],
  line: ['Nobody is under the floor. Nobody ever was, tonight.', 'You kept the glass clear and your hands off the frame, and they walked home.'],
  door: [['', 'She is twelve winters older. She is looking straight at you.'], ['Nell', 'Signaller Aldous? I’ve come to relieve you.'], ['Aldous', 'You’re late, Nell.'], ['Nell', 'I know. They stood me down. Nobody got through to tell you.'], ['Nell', 'I should have walked up anyway. I’ve thought it every winter since.'], ['Aldous', 'The road’s clear. They’ve all gone down to Town.'], ['Nell', 'I saw them to the lane. They’re warm now.'], ['Aldous', 'The book isn’t signed.'], ['Nell', 'I’ll sign it. Fetch your coat, Edward. Your turn is done.'], ['', 'She writes: Relieved. Box closed.'], ['', 'The glass clears, and stays clear.']],
};
