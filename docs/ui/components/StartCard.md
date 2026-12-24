# StartCard

Something is starting: a workspace, a game server, a virtual machine. One card says what it is, how far it got and what the cluster reports.

- **Head:** logo (`logo`) or picture (`mark`), `title`, quiet `sub`, and the state as a word (`state`, `word`) with the time since it began (`since`).
- **Progress:** `steps` and `current` draw [Steps](Steps.md) in the colour of the thing that starts. The colour comes from the logo; `tint` sets another one.
- **Failed:** `problem` says what went wrong and what to do about it, `events` keeps the raw messages one click away.
- **Actions** stay at the bottom right, so they do not move while the card fills.
- Never show invented step times. A step without a measured time has none.
