# PortMap

The front panel of a switch: odd ports on top, even below, as on the hardware. Columns wrap into banks when the space is narrower than the switch (24 ports fit the Inspector).

- A linked port is filled (`bg-300`), an empty one outlined, a disabled one dashed. A line under the port means it draws PoE.
- Colour only for trouble: `tone: 'danger'` on a port that should be up and is not.
- Each port has a tooltip (`Port 5 · ws-elia · 1 GbE · PoE 3.2 W`). Click or arrow keys select; show the selected port's details below the map.

Example: `src/routes/(app)/network/+page.svelte`
