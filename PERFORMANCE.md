# Speed-up work: done and left

Scope: five small wins (numbered 1, 2, 3, 4 and 6). An on-screen weak-graphics-chip warning was left out.

## Done

**1. Freeze walking up to the shop (much smaller, not gone)**
- All 46 shop items are now built during loading (about 4 s of extra loading).
- The shop is also sent to the graphics chip during loading.
- Worst stall on walk-up: 3 to 5 s at first, 1.7 s after the lighter shelf suits, 0.24 s now.

**2. Inside shelves**
- They now appear 18 m from the middle of the shop, about 13 m outside the door, instead of 42 m.

**3. Merging shop parts (works, gain not yet proven)**
- All price cards are now one piece on the shelves and one in the windows.
- With the shop screen closed, shelf parts that look alike are drawn as merged pieces. Opening the screen swaps back to single items.
- The inside view looks unchanged, and buying and closing work.
- The counts don't add up yet: at the door, draws went from 1,286 to 1,056, less than expected, and triangles rose from 6.7 to 7.2 million.

**4. Loading far places later (almost nothing to gain)**
- The GUC campus was already built only on approach (32 ms at startup).
- Delaying the New Cairo compound saved 0.4 s of loading but froze 0.5 to 1.1 s on arrival, so it was put back.

**6. Heavy spot 60 m in front of the shop (checked, nothing changed)**
- It is the old town square in view, not one object.
- Roughly, in million triangles: street 1.2, buildings 0.7, cars 0.35, shop 0.3, people 0.25, ahwa 0.2, Talabat stand 0.17.
- It still ran at 77 to 87 frames a second.

## Left

1. Count what is really drawn from the shelves, and confirm the single items are hidden while the merged ones show.
2. If merging does not lower draws, or raises triangles much, fix it or remove it and keep only the merged price cards.
3. With real keys: select, spin, wear, take off, and reload to check the inventory stays.
4. Check the price cards (Arabic lettering, owned and worn labels) and the shop windows from outside.
5. Measure standing, walking and turning at the door, inside and 60 m out, average and slowest frame.
6. Compare total loading time with and without the shop pre-building.

## Known limits

- Not tested on an M1 Mac.
- Timings on the test laptop vary between runs, so draw and triangle counts are the firmer numbers.
