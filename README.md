# Latak

You are late. You cannot afford a cab. Hang off an auto and wreck the city.

**Play:** https://latak.vercel.app (one finger on a phone, or the space bar on a laptop)

## The real problem

Getting across Hyderabad on time with no money for a cab. You hang on to whatever is moving in the right direction, you get shouted at, and you try again tomorrow.

Latak turns that commute into a one-finger swinging game. Hold to grab a vehicle and let go when the rope turns gold. Fly through chai stalls, laundry and political banners while a ticket checker on a scooter chases you. Smashing things slows him down, raises your multiplier and fills the Jugaad bar.

## What the AI does

- **Builds your commute.** Type where you are going and why you are late. Gemini returns the real places on the way, the sky and skyline at each one, the traffic, what there is to smash, the hoardings, the chai stalls and what drivers shout at you.
- **Writes tomorrow's paper.** After a run it reads what actually happened and prints the front page of THE DAILY LATAK, with an insult built from your real numbers.
- **Dares you.** It picks the next three dares from your weak spots, inside limits the game sets so they are always possible.
- **Plays against you.** In City vs You it names your habit and changes the traffic to punish it. It never changes a city that friends share.
- **Commentates your party.** After a round it writes the front page and one line for every player, from what they really did.
- **Speaks for your friends.** When a friend beats you they can leave a trap on your road, and the AI writes the line you read when you walk into it.

**How it works.** Every call asks `gemini-3.5-flash-lite` for JSON in a fixed shape. If it is slow or fails, `gemini-3.1-flash-lite` starts too, then each again in turn, and the first good answer wins. The game never trusts the answer as it is: numbers are clamped to playable ranges, dares can only come from a list the game sends, real company names are swapped out, and jokes that do not fit a hoarding are replaced. The newspaper gets the measured facts of the run in plain words, such as metres, perfect releases and what you hit.

If the AI is busy, the game retries on a second model. If that fails too, it builds a city from the words you typed and uses prepared jokes, so the game never stops.

## Play with friends

**Host a party** and you get a 4-letter code and an invite link. Up to 8 friends stand in the street with you, the host presses Start, and everyone crosses the same city at the same moment for 90 seconds. You see each other swing past. Fall and you are back up in a second. The best run wins, and the AI roasts everyone. The host can type a commute and the AI builds it for the whole party.

If nobody is online, a code still works: it always gives the same city. You race your friend's ghost, bounce off the spot where they crashed, and leave them a trap when you beat them. Nobody has to be online at the same time. The five "locals" on the board are game characters, and they are marked as such.

## How it is made

Plain JavaScript and three.js, no framework and no build step. Four small Vercel functions talk to Gemini and to Supabase Storage, and parties run on Supabase Realtime. Many of the models are free work by Kay Lousberg and Kenney: see [CREDITS.md](CREDITS.md). The design reasons are in [DESIGN.md](DESIGN.md). All sound is generated in the browser.

| Path | What it holds |
|---|---|
| `public/js/world.js` | Physics, seeded city, every scoring rule |
| `public/js/stage.js` | Camera, light, city and effects in 3D |
| `public/js/models.js` | Loads the artists' models, builds the Indian traffic and stalls, dresses the characters |
| `public/js/party.js`, `lobby.js` | Live connection, lobby, rounds, standings |
| `public/js/meta.js` | Dares, ranks, shop, attendance, locals |
| `public/js/main.js` | Screens, runs, friends, AI calls |
| `api/`, `lib/` | City builder, newspaper and dares, rooms |
| `test/` | Fairness and safety checks |

Run the checks with `npm test`. To run the game yourself, set `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `SUPABASE_PUBLISHABLE_KEY`, then run `npx vercel dev`.

Built for Larpathon on 22 December 2026 with Claude Code.
