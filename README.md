# The Final Feud: 2026 NYE Edition

A private, real-time party game: one TV, one organizer phone, and every contestant's phone as a buzzer. Hosted by Nico.

| Screen | Address |
| --- | --- |
| TV | `/tv` |
| Organizer (PIN) | `/host` |
| Players | `/play`, or scan the code on the TV |

## Running the party

1. On the laptop connected to the TV, open `/tv`. Click once for sound and full screen.
2. On your phone, open `/host`, enter the PIN and tap **New party game**. Type its four-letter code on the TV.
3. Everyone scans the code and picks their picture.
4. In **Teams**, move people around or tap **Shuffle teams**. Then **Play**, **Start the show**.
5. The big button at the bottom is always the next step. Tap an answer when somebody says it. Made a mistake? **Undo**.

To rehearse alone, tap **New test session**, open the TV with its code, then **Start autopilot**.

## If something goes wrong

- **A phone dies or closes:** reopen the link. It goes straight back to the same seat. On a different phone: Teams, •••, *Let them rejoin on another phone*.
- **A buzzer fails:** tap *Buzzed first* under that contestant.
- **The TV freezes:** refresh it. Nothing is lost.
- **Slow laptop:** Setup, TV graphics, Low. It also steps down by itself.
- **The internet goes down:** use the local backup below.

## Local backup

Needs [Node.js 20+](https://nodejs.org) on the laptop. From the ZIP, open `Start Final Feud (Mac).command` or `Start Final Feud (Windows).bat`. Phones must be on the same Wi-Fi. To carry on a hosted game, download a backup file from Setup beforehand and choose **Load a backup file** in the local organizer screen. The two systems do not sync by themselves.

## Your own voice clips (optional)

Add MP3s to `server/private/voice/`, named after the line, such as `numberOne-0.mp3` for the first line in the `numberOne` list in `server/nico.ts`. Without clips, Nico uses speech bubbles.

## Development

`npm ci`, `npm run build`, `npm start`. Tests: `npm test`. Browser playthrough: `node scripts/full.mjs`.

Questions, answers and photos are not in this repository in readable form. They live in `party.vault`, encrypted with AES-256-GCM and opened only with the `PRIVATE_KEY` environment variable.

| Variable | Purpose |
| --- | --- |
| `ORGANIZER_PIN` | Organizer sign-in |
| `SESSION_SECRET` | Signs organizer sessions and image links |
| `PRIVATE_KEY` | Opens `party.vault` |
| `DATABASE_URL` | Postgres. Without it, games are saved to `data/` |
