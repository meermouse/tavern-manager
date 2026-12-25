# Tavern Tracker

A web app that helps groups of friends playing **World of Warcraft: Forever** keep track of everyone's characters, so it's easy to see who's levelled where and plan dungeon runs together.

Players sign in with their Battle.net account, add their characters, and join a **Tavern**: a shared group where everyone can see each other's progress at a glance.

---

## Core concepts

| Concept | Description |
|---|---|
| **User** | A person who signs in with Battle.net. Has a display name (their "IRL name") shown to the rest of the Tavern. |
| **Character** | A WoW Forever character owned by a user. A user can have many characters. |
| **Tavern** | A named group of characters that can track each other's progress. A user can add any of their characters to a Tavern, and can belong to more than one Tavern. |
| **Tavern admin** | A member with extra rights in one Tavern. The Tavern's creator (its owner) is always an admin, and can make other members admins. |

## Features

### MVP
- **Battle.net login.** OAuth 2.0 sign-in; no separate passwords.
- **Add characters.** Import characters from the signed-in Battle.net account, or add one manually by first name + surname.
- **Dungeon finder.** Browse the original level-60 dungeons and nine new WoW Forever dungeons, with recommended group sizes and faction access. Tavern characters appear in every matching level range. New dungeon levels and access notes follow [Blizzard's dungeon announcement](https://news.blizzard.com/en-us/article/24301455/explore-the-new-dungeons-of-world-of-warcraft-forever).
- **Dungeon quests.** Under each dungeon's name in the finder (tavern Dungeons tab and My dungeons) is a grid of ! markers, one per quest that sends you into that dungeon, since these usually carry the best rewards for the level. Hover over or tab to a marker to see the quest name, who gives it and where to find them. Gold markers are for both factions, blue for Alliance only and red for Horde only; when a tavern's faction filter is set to one side, the other side's quests are hidden. Class quests, and quests that start from an item dropped inside, are left out. The list covers the original dungeons and the nine new Forever ones (`apps/web/src/dungeonQuests.ts`); the Forever quests come from [mmonster.co's dungeon quest list](https://mmonster.co/wow-forever/guides/dungeons/quests), leaving out quests that start from an item and their follow-ups. Some of the higher-level Forever quests have no giver on record yet, and their card says so.
- **Dungeon pages and boss loot.** Each dungeon has its own page (`/dungeons/<slug>`) with its level range, location, quests and your characters in range. Its bosses are listed in kill order as collapsible panes (with **Expand all** / **Collapse all**), followed by any rare spawns and events that drop loot; opening one shows a card for each notable drop, coloured by its WoW Forever quality, with its slot or type and its chance per kill, linking to the item on Wowhead's WoW Forever database. Every dungeon has this, the nine new Forever ones included. The data is generated into `apps/web/src/bossLootData.ts` from two sources. The items and their Forever quality (most old boss drops are blue now, and many bosses got new drops and recipes) come from [mmonster.co's dungeon guides](https://mmonster.co/wow-forever/guides/dungeons), which also give the Forever dungeons' boss lists (`FOREVER_BOSSES` in `apps/web/src/dungeons.ts`). The drop chances come from the open-source [CMaNGOS Classic database](https://github.com/cmangos/classic-db) for items the original dungeons already dropped, or from mmonster where it has them (City of Dalaran so far). A drop that's new in Forever and has no known odds shows **?**. Classic odds may not match Forever exactly, so treat them as a guide.
- **Dungeon log.** The My dungeons page has a checklist per character: tick off each dungeon as it's completed (the date is saved with it, and unticking removes it). Tavern friends see a ✔ Done badge next to the character in the dungeon finder, and the character details pane lists what they've completed. Ticking a dungeon also posts "X cleared <dungeon>" to the activity feed of every tavern the character is in, so friends can raise a 🍺; unticking it takes the post down. Only the character's owner can change its log. Stored as `characters.dungeons_completed` (dungeon name → date logged) and set via `POST /api/characters/:id/dungeons` with `{ dungeon, completed }`.
- **Dungeon runs.** A tavern's **Dungeons** tab has three views: **Finder** (who's in range, with **+ Log run** on every dungeon), **Runs** and **Bosses**. Any member can log a run for the whole group: the dungeon, the date, which of the tavern's characters were there, the bosses killed, whether they cleared it, and optional notes. A clear ticks the dungeon off in every party member's dungeon log, keeping the date if it was already ticked. Each run gets one feed post naming the whole party ("🗝️ Judy, Grim and Thorn cleared Ragefire Chasm", or "⚔️ … ran Uldaman (3 bosses down)" for a partial run). **Runs** lists every logged run, newest first. Tavern admins can edit a run (dungeon, date, party, bosses, outcome, notes), which updates its feed post too; making it a clear ticks the dungeon off for the party, but an edit never unticks anything. Whoever logged a run, or a tavern admin, can delete it, which also removes its post but leaves dungeon log ticks alone. **Bosses** shows, for each dungeon the tavern has run, how many runs and clears there have been and every boss with its kill count; bosses not yet killed are dimmed. Every dungeon comes with its boss list (`apps/web/src/dungeons.ts`); the group can also type in other names as they log runs, and the run form offers names the tavern has logged before. Stored in `dungeon_runs` and `dungeon_run_characters`; see `apps/api/src/routes/runs.ts`.
- **Map of Azeroth.** The home page embeds the interactive [Forever Map](https://wowforevermap.com/) by wowforevermap.com, a separate fan site, credited with a link to the full map. A "Simple map" tab switches to our own stylised map (classic continents plus Zephras Isle, Riverglades, Shen'dralas and Mount Hyjal, with capitals, towns and dungeon entrances), which also serves as a fallback if the embed doesn't load. The choice is remembered per browser.
- **Activity feed.** Each Tavern's home tab is a social-style feed of level-ups (with milestone and max-level highlights), newly equipped rare/epic/legendary gear, achievements, and new members and characters. Members can write their own posts too, with text and pictures, posted as themselves or as one of their characters (picked from a **Post as** dropdown); authors and admins can delete them. Friends can raise a 🍺 **Cheers** on any post. The first sync of each character records a silent baseline, so adding a character doesn't flood the feed. See [docs/activity-feed.md](docs/activity-feed.md).
- **Generated images.** Tavern admins get a **🎨 Commission painting** button on feed posts with characters in them (dungeon runs, loot, level-ups and so on) that has the post painted as a picture in the World of Warcraft art style, posted to the feed for everyone once it's finished. The characters' Blizzard renders go along as reference images, with their race, class, gear and the dungeon they ran, so a run becomes an action shot of that party in that dungeon. The tavern's owner can also create **✨ Special posts** from the post box, such as a 🎄 Christmas picture of every character in the tavern. Uses the OpenAI Images API (`OPENAI_API_KEY`); painting takes a minute or two and runs in the background. See [docs/generated-images.md](docs/generated-images.md).
- **Character portraits.** Each character's Blizzard render headshot (from the character-media endpoint) is shown as a class-coloured icon wherever the character appears: the character table, feed posts, the dungeon finder, My characters and the tavern sidebar. Characters without an image yet (e.g. pending) show their initial instead.
- **Profile radar.** The character details pane has a **Profile**: a six-axis radar of where the character ranks among the tavern (or, on the top-level Leaderboard, everyone in your taverns) on **Gear** (total gear item level), **Combat** (kills), **Survival** (kills per death), **Questing** (quests completed), **Wealth** (gear value at auction) and **Social** (cheers received). Each axis is scored by rank, first at the edge and last in the middle, so one huge number can't flatten everyone else and stats with different units share a scale; a zero sits in the middle unranked, as nobody wins with nothing. **Compare with** lays another character's shape over it, and a table alongside gives each stat's value and rank. The stats are the leaderboard's (`apps/web/src/radar.ts`).
- **Hover cards.** Hover over (or tab to) any character, anywhere in the app, to see a quick profile card: portrait, level, race and class, title, guild, faction, ruleset, player, item level and achievement points. Hover over any item (feed loot posts, the details pane's gear) for a WoW-style tooltip: item level, binding, slot and type, armour or weapon damage, stats, enchants, durability, required level, equip effects, set and flavour text, as far as the Blizzard API provides them. Touch screens skip these, since there's no hover.
- **Character details.** Click a row in a tavern's character table to open a details pane above it: the full-body render, title, guild, faction, ruleset, total item level (every equipped item added up, shirts and tabards excluded), achievement points, last seen in game, everything they have equipped (quality-coloured, in paper-doll order), and their latest feed posts. Click the portrait to open it full-screen at Blizzard's largest render size, then scroll, double-click or use +/− to zoom and drag to pan. Click the row again, press Esc or ✕ to close.
- **Taverns.** Create a Tavern, invite friends with a shareable invite link/code, and choose which of your characters to add to it.
- **Tavern admins.** Each Tavern has admins: the owner always is one, and can make any other member an admin (or take it away) from the Members panel. Admins get an **Admin** row in the character details pane, where they can:
  - **Change a character's IRL name** in that Tavern, e.g. when two people share a Battle.net account. This doesn't change the player's own display name or what other Taverns show; **Reset IRL name** goes back to the display name.
  - **Remove any character** from the Tavern (the character stays with its owner).
  - **Edit dungeon runs** (see Dungeon runs above).

  Stored as `tavern_members.is_admin` and `tavern_characters.irl_name`. Admin checks live in `apps/api/src/tavernAccess.ts`, the place to extend as admins get more rights.
- **Character list (primary screen).** A sortable, filterable table of every character in the selected Tavern, with these columns:

  | Column | Source |
  |---|---|
  | Character name | Blizzard API (`name` + `surname`) |
  | Ruleset | Blizzard API (Normal, PvP, Roleplay, Roleplay PvP) |
  | IRL name | The owning user's display name in the app, unless a Tavern admin set one for this Tavern |
  | Class | Blizzard API |
  | Race | Blizzard API |
  | Level | Blizzard API |
  | Professions | Blizzard API (`/professions`): both primary profession slots as icons with their skill level (empty slots shown as a dashed ring); hover for the name, rank and skill, e.g. "Alchemy · Artisan · 225 / 300" |

- **Professions.** Each character's two primary professions and their skill levels are synced from Blizzard's `/professions` endpoint (best-effort, alongside the character) and shown as icons in the character table, My characters and the leaderboard, with a tooltip giving the profession, rank (Apprentice → Artisan) and skill. The details pane and character hover cards list them too, along with secondary skills (Cooking, First Aid, Fishing). The character table can be filtered and sorted by profession, and the leaderboard can rank by profession skill.
- **Refresh.** Character data refreshes on a schedule and on demand.
- **Leaderboard.** A friendly competition: a tavern's **Leaderboard** tab (and a top-level Leaderboard page covering your characters plus everyone in your taverns) ranks characters by a stat picked from a drop-down, with 🥇🥈🥉 for the podium, a highest/lowest-first toggle and a "best character per player" option. The default is **total gear item level** (all equipped item levels added up, shirt and tabard excluded). Stats come from data we already sync (gear, level, achievements, cheers) plus two best-effort Blizzard endpoints synced alongside each character: `/achievements/statistics` (lifetime counters such as total deaths, kills, deaths from falling, drinks consumed) and `/statistics` (the character sheet: health, strength, armor, crit...). Lifetime counters are merged into the stored ones on each sync rather than replacing them, so a counter Blizzard stops reporting keeps its last value. Stats are only offered when someone has data for them, and any statistic Blizzard returns that isn't in the curated list still appears under "Every other statistic".

- **Progress.** A tavern's **Progress** tab charts every character's level over time, one line each, over the last 7 or 30 days or all time. Up to eight characters get their own colour at once (the highest-levelled by default; click names in the legend to swap them in and out), and everyone else stays on the chart as a faint line. Hover over the chart for each character's level at that moment. Under it, **Levels gained** ranks characters by levels gained in the range, with 🥇🥈🥉 (ties share a place). The lines come from level-up feed posts (which go back to when a character was added), daily snapshots and the current level (`GET /api/taverns/:id/progress`; see `apps/api/src/snapshots.ts`).
- **Census.** A tavern's **Census** tab shows its make-up: headline numbers (characters, players, average level, level 60s, Horde · Alliance), a **Gaps** box calling out what's missing ("No healer at levels 30–39", classes nobody plays, primary professions nobody has), a **Roles by level** grid of who could tank, heal and deal damage in each ten-level bracket, and bars counting characters by class, race (per faction), primary profession and secondary skill, each naming who it is (with their skill, for professions). Roles are the ones owners picked on My characters; characters without any go by what their class can do, marked *. Every class, race and classic profession is listed even at zero, since the gaps are the point. It follows the faction filter. Worked out in the browser from the roster (`apps/web/src/census.ts`).
- **Daily snapshots.** After every successful sync, a character's level, item level, achievement points, gear value and full statistics are saved as that UTC day's row in `character_snapshots`, overwritten by later syncs that day (only when something changed). The characters table only keeps the latest values; snapshots keep the history, for charts and for "most gained this week" style competitions.
- **Yesterday on the auction house.** Every morning (UTC) each tavern's feed gets a ⚖️ post about the previous day on the region's WoW Forever auction houses: the three **most in demand** items (most sales, with the average price paid per item), the item **most gold was spent on** (also with its average price), and the **priciest listing** seen that day. Blizzard only shows what's listed right now, never what sold, so sales are estimated by comparing each hourly auction fetch (the same one Net worth uses, no extra requests) with the one before. A listing that vanished while it still had time left (by its `time_left` band) probably sold, and a commodity listing whose quantity dropped sold the difference. Listings that might simply have expired don't count, and neither does one replaced by a cheaper listing of the same item and stack (cancelled to undercut). Other cancellations still look like sales, so the numbers are rough. Joke listings hoping for a misclick (a 9,999,999g Malachite) are filtered out: a vanished listing doesn't count as a sale if it was over 10× the item's going price, and the priciest listing must be within 3× the going price, for an item listed at least twice in the region, and not grey. A day needs 12 hourly comparisons before it's posted, so a half-watched first day is skipped. The previous fetch's listings (about 6 MB compressed for EU) are kept in Netlify Blobs (or `.data/auction-listings` under the Node server, set by `AUCTION_LISTINGS_STORE`; `off` turns this off), not the database, so the hourly read-back doesn't eat database egress. The database only keeps the daily totals (`auction_sales`, two weeks), one row per day (`auction_daily`) and cached item names (`item_names`). See `apps/api/src/auctionActivity.ts`. Posts are shown in taverns with a character in that region, can be cheered, and filtered with the **Auction house** post type.
- **Your local market.** After the region post, each tavern gets its own 🧭 post: what sold yesterday for the levels its characters are at. It takes the tavern's five characters with the latest posts (else the latest to log in), splits them by faction and by level (a gap of more than 8 levels starts a new group, at most three groups), and for each group names the zones they're probably questing in (a classic levelling-zone table by faction and level) and lists up to five items within 3 levels of them that sold on their side's auction houses (plus the neutral ones), most bought first, each with its average price paid. An item's level is the level needed to use it or, for items anyone can use (cloth, herbs, potions without a requirement), its item level: Linen Cloth is level 5, Runecloth 50. Auction houses never say where an item came from, so "their area" means "their level". For this the hourly comparison also keeps sales by faction (`auction_faction_sales`, from the house's name, four days), and item levels are looked up once from the item API and cached in `item_names`. A run looks up at most 80 new items; a tavern whose best sellers aren't all known yet waits for the next hour, up to three runs, then posts with what it has. See `apps/api/src/tavernMarket.ts`. It's in the **Auction house** post type.
- **Net worth.** What everyone's equipped gear would fetch on the auction house. Every hour the API fetches the region's WoW Forever auction houses and saves each item's going price: the median of every house's cheapest listing, so one silly listing can't set it. An item that isn't listed right now keeps its last known price. A character's gear value is the sum of what they're wearing, each item at its auction price or, when it isn't listed (soulbound gear never is), at its vendor sell price (`sell_price` from the equipment endpoint). Without the vendor fallback, a level 10 in a couple of bought greens outscored a level 46 in dungeon blues. The character details pane lists each item's value, marked AH or vendor, with the total. Pick **Gear value (auction house)** on a leaderboard to rank by it; a line above the table adds everyone up as **Tavern net worth** (or **Combined net worth** on the top-level Leaderboard). The richest character holds the 💰 **Moneybags** title. The auction API isn't documented: we use the paths the community has found (`/data/wow/ruleset/{id}/auctions/{house}` and `/commodities` in the `dynamic-forever-{region}` namespace). Listings don't say who's selling, so this can't track anyone's auction house sales. See `apps/api/src/prices.ts` and `apps/api/src/blizzard/auctions.ts`. To see how the fetch is doing, open **Auction house prices** at the bottom of the Leaderboard page or a tavern's Leaderboard tab: it shows when prices were last saved, the last error, and every request the last fetch made (status, time, size and what came back). Tavern admins get a **Fetch now** button there (`POST /api/auction-prices/refresh`), which ignores the hourly limit. Each request gives up after 15 seconds, so a slow auction house shows up as a timeout instead of the scheduled function quietly running out of time.

- **Titles.** Held by whichever character (or, for player titles, player) in a tavern currently leads a stat. A tavern's **Titles** tab shows a grid of every title with its holder; unclaimed titles are greyed out. Clicking a title drops down its standings: the holder at #1, then everyone else in the running, so you can see who's about to take it. Holders also get a medal next to the character (character table, details pane, hover card) and on their player in the top bar. Titles are worked out live from synced data. The holder keeps a title until someone strictly beats them, so a tie goes to whoever got there first (holders and the date they took each title are saved in `tavern_title_holders`). A tie for the lead with no holder among it leaves the title unheld, shown as "N-way tie" with no medal, until someone pulls ahead. Nobody wins with a score of 0, and characters with no data for a stat are left out of its standings.

  | Title | Awarded for |
  |---|---|
  | 🎲 **The Ninja** | Highest share of loot rolls that were Need (need ÷ need + greed + disenchant), at least 10 rolls. Hidden while no one has loot roll statistics: WoW Forever's API stopped sending its Loot category (need, greed and disenchant rolls, gold looted) in late 2026, and the title returns by itself if it comes back |
  | 🍳 **Head Chef** | Highest Cooking skill (from synced professions) |
  | 🎣 **Old Man and the Sea** | Highest Fishing skill |
  | 🩹 **Field Medic** | Highest First Aid skill |
  | 👥 **Altaholic** | Player title: most characters in the tavern, at least 2 |
  | 🕹️ **He Who Has No Life** | Player title: highest combined level of their characters in the tavern |
  | 💀 **Corpse Runner** | Most total deaths |
  | 🪂 **Gravity Tester** | Most deaths from falling |
  | 🍺 **Regular** | Most drinks consumed |
  | 🐇 **Bunny Slayer** | Most critters killed |
  | 🤦 **Unimpressed** | Most facepalms |
  | 🏕️ **Happy Camper** | Most times camped |
  | 🥊 **Punching Bag** | Most duels lost |
  | 🧪 **Juiced** | Most elixirs consumed |
  | 👋 **Hello There** | Most waves |
  | 📜 **Errand Runner** | Most quests completed |
  | 🏠 **Homebody** | Most times hearthed |
  | 😂 **Class Clown** | Most laughs |
  | 🎻 **Tiny Violinist** | Most times playing the world's smallest violin |
  | 🗡️ **The Butcher** | Most kills (creatures killed, if there's no total) |
  | ⚔️ **Not completely useless** | Best kill/death ratio (kills ÷ total deaths, no deaths counting as one), at least 100 kills |
  | ✨ **Best Dressed** | Highest average (equipped) item level |
  | 💰 **Moneybags** | Most valuable equipped gear at auction house prices, not counting the shirt and tabard slots (see Net worth) |
  | 📣 **Town Crier** | Most feed posts (level-ups, loot, achievements) |
  | 👻 **Gone Fishin’** | Longest since last logging in, at least a day |

  The statistic-based titles read Blizzard's `/achievements/statistics`. WoW Classic's API has no wealth or combat-record statistics (gold owned, largest hit or heal), so titles can't use those.

  Definitions live in `apps/api/src/titles.ts`; add an entry to `TITLES` for a new one (`lowestWins` flips the order, `subject: 'player'` ranks players instead of characters).

### Ideas for later
- Role (tank / healer / DPS) per character
- Item icons and tooltips (needs the Forever static-data namespace for `/data/wow/media/item/{id}`)
- Character details on the My characters page and from feed posts
- Feed comments (see [docs/activity-feed.md](docs/activity-feed.md#ideas-for-later))

---

## Tech stack

| Layer | Choice |
|---|---|
| Frontend | React + Vite (TypeScript) |
| Table | TanStack Table |
| Data fetching | TanStack Query |
| Routing | React Router |
| Backend API | Small TypeScript API (e.g. Hono on Cloudflare Workers, or Node/Express) |
| Database | Postgres (e.g. Supabase or Neon) or Cloudflare D1 |
| Auth | Battle.net OAuth 2.0 (authorization code flow) |

> **Why a backend?** The Battle.net OAuth code exchange and all Blizzard API calls need the client secret, which must never ship to the browser. The React app only talks to our own API.

---

## Blizzard API

WoW Forever characters are **realmless**. They are identified by first name + surname, unique per region.

```
GET https://{region}.api.blizzard.com/profile/wow/character/{name}-{surname}
    ?namespace=profile-forever-{region}
```

- `{name}-{surname}` is lowercase, e.g. `judgement-judy`.
- `{region}` is one of `us`, `eu`, `kr`, `tw`.
- Guild rosters: `/data/wow/guild/{guild-slug}/roster` (profile namespace).

**Caveats**
- The Forever API is **not officially documented yet** and may change.
- Character data updates when the character **logs out**, so levels can lag behind live play.
- Low-level characters (reportedly under level 10) may not be returned by the character endpoint. Show these as "pending" and retry.
- Respect Blizzard's rate limits: cache responses and refresh on a schedule rather than on every page load.

**Open question:** whether the account-level endpoint (`/profile/user/wow` with the `wow.profile` scope) returns Forever characters. If it doesn't, character import falls back to manual name + surname entry with an ownership check.

---

## Data model

```
users
  id, battlenet_id, battletag, display_name, created_at

sessions
  id (sha256 of cookie token), user_id → users, bnet_access_token,
  bnet_token_expires_at, expires_at

characters
  id, user_id → users, region, name, surname, ruleset,
  class, race, level, status (ok | pending | error), sync_error,
  last_synced_at, last_attempt_at,
  guild, faction, gender, title, item_level, achievement_points,   -- details pane
  avatar_url, inset_url, render_url, media_synced_at,              -- character-media renders
  equipment (jsonb), equipment_synced_at                           -- full equipped gear

taverns
  id, name, owner_id → users, invite_code, created_at

tavern_members
  tavern_id → taverns, user_id → users, is_admin, joined_at

tavern_characters
  tavern_id → taverns, character_id → characters, irl_name (admin-set, null = owner's display name)

feed_events, feed_reactions, character_items, character_achievements, post_images
  activity feed; see docs/activity-feed.md

auction_prices
  region, item_id, price (copper per unit), listings, updated_at     -- last known going price, for net worth

auction_snapshots
  region, attempted_at, fetched_at, houses, items, error            -- when each region's houses were last fetched

auction_sales
  region, day, item_id, purchases, units, copper                    -- estimated sales per item per day (UTC)

auction_daily
  region, day, comparisons, houses, priciest, posted_at             -- per day: hourly comparisons, priciest listings, post

item_names
  id, name, quality, fetched_at                                     -- static item data, for auction posts

character_snapshots
  character_id, day, level, item_level, achievement_points,
  gear_value, statistics, character_stats, taken_at                 -- one row per character per UTC day, for history
```

---

## Getting started

### Prerequisites
- Node.js 20+
- *(Optional for local dev)* A Blizzard developer account and API client: <https://develop.battle.net/>
  - Add your redirect URI, e.g. `http://localhost:5173/auth/callback`
- *(Optional for local dev)* Postgres. Without `DATABASE_URL` the API uses an embedded Postgres ([PGlite](https://pglite.dev)) stored in `apps/api/.data/`.

### Install & run

```bash
npm install
npm run dev        # starts the Vite dev server (5173) and the API (8787)
```

Then open <http://localhost:5173>.

**Zero-config local mode:** with no Battle.net credentials, the API enables a *dev login* (sign in with any BattleTag) and a *mock Blizzard client* that returns deterministic fake character data. Any character whose name contains "pending" behaves like a low-level character the API doesn't return yet. Open a second browser profile to play as a friend.

### Environment variables

Copy `apps/api/.env.example` to `apps/api/.env` (never commit this file):

```bash
BNET_CLIENT_ID=your_client_id
BNET_CLIENT_SECRET=your_client_secret
BNET_REDIRECT_URI=http://localhost:5173/auth/callback
BNET_REGION=eu
DATABASE_URL=postgres://...          # optional locally; required in production
SESSION_SECRET=a_long_random_string
```

| Variable | Default | Notes |
|---|---|---|
| `DEV_LOGIN` | on when no Battle.net creds | Never enabled in production |
| `BLIZZARD_MOCK` | on when no Battle.net creds | Fake character data |
| `REFRESH_INTERVAL_MINUTES` | `30` | How stale a character must be before the scheduler refreshes it |
| `OPENAI_API_KEY` | — | Turns on admin **Commission painting** (see [docs/generated-images.md](docs/generated-images.md) for the other `OPENAI_IMAGE_*` settings) |
| `IMAGE_MOCK` | on when no OpenAI key | Placeholder pictures instead of calling the image API; never in production |

In the web app, `VITE_API_URL` (see `apps/web/.env.example`) only sets where the Vite dev server proxies `/api` and `/auth`. The browser always talks to the same origin, so cookies stay first-party.

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Run frontend and API in development |
| `npm run build` | Production build (API → `apps/api/dist`, web → `apps/web/dist`) |
| `npm start` | Run the built API, which also serves the built web app |
| `npm run lint` | Lint the codebase |
| `npm run typecheck` | Type-check all packages |
| `npm test` | Run tests (API against in-memory Postgres; table component in jsdom) |

---

## Hosting on Netlify

The repo is ready to deploy to Netlify as-is (`netlify.toml`):

| Piece | Netlify feature |
|---|---|
| React app | Static site from `apps/web/dist`, with an SPA fallback |
| API (`/api/*`, `/auth/*`) | One Netlify Function (`netlify/functions/api.ts`) running the same Hono app via `hono/netlify` |
| Scheduled refresh | Scheduled Function (`netlify/functions/refresh.ts`), every 30 minutes |
| Auction prices | Scheduled Function (`netlify/functions/refresh-prices.ts`), hourly; also posts "Yesterday on the auction house" |
| Last hour's auction listings | [Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/) store `auction-listings` (no setup needed) |
| Generated images | Background Function (`netlify/functions/generate-image-background.ts`), up to 15 minutes per picture |
| Database | Postgres: [Netlify DB](https://docs.netlify.com/build/data-and-storage/netlify-db/) (Neon) sets `NETLIFY_DATABASE_URL` automatically, or any Postgres via `DATABASE_URL` |

Because the API is served from the same origin as the site, there's no CORS to configure, and the session cookie is first-party.

**Steps**

1. Create a site from this repo in Netlify (build settings are picked up from `netlify.toml`).
2. Add a database: either enable Netlify DB, or set `DATABASE_URL` to a Postgres (e.g. Neon or Supabase) connection string. Tables are created automatically on first request.
3. In your Blizzard API client, add the redirect URI `https://<your-site>.netlify.app/auth/callback`.
4. Set environment variables (Site configuration → Environment variables), scoped to **Functions**:
   `BNET_CLIENT_ID`, `BNET_CLIENT_SECRET`, `BNET_REDIRECT_URI`, `BNET_REGION`, `SESSION_SECRET` (16+ random characters),
   and optionally `OPENAI_API_KEY` for generated images.
5. Deploy.

Deployed functions always run in production mode: Secure cookies, no dev login, no mock data. `netlify dev` keeps the local defaults.

The plain Node server (`npm run build && npm start`) also works for hosts like Fly.io, Render or a VPS. It serves the API and the built web app from one process and runs the refresh and the hourly auction price fetch on in-process timers.

---

## How it works

- **Auth:** Battle.net OAuth authorization-code flow (`openid wow.profile`). The CSRF `state` lives in a short-lived signed cookie. Sessions are random tokens in an httpOnly cookie, stored hashed in the `sessions` table (30 days). The user's Battle.net access token is kept on the session so characters can be imported.
- **Characters:** added manually (first name + surname + region) or imported from `/profile/user/wow`. A character can only be claimed by one user (unique on region + name + surname, case-insensitive). If import fails, the UI falls back to manual entry.
- **Blizzard client:** client-credentials app token (cached), `GET /profile/wow/character/{name}-{surname}?namespace=profile-forever-{region}`. A 404 marks the character **pending** and it is retried later. Because the Forever API is undocumented, the response parser is deliberately tolerant (`character_class`/`playable_class`, localized names, several ruleset shapes); see `apps/api/src/blizzard/client.ts`.
- **Portraits:** `GET /profile/wow/character/{name}-{surname}/character-media` returns render URLs on `render.worldofwarcraft.com` (`avatar`, `inset`, `main`, `main-raw`; older `avatar_url`/`bust_url`/`render_url` are also read). Only `https://` URLs are stored. They're fetched when a character has none, when Blizzard reports a new login (appearance only changes in game), or once a day, and a failed fetch keeps the old images. The browser loads the images straight from Blizzard's CDN. The mock client draws stand-in SVG portraits so local dev shows something.
- **Character details:** `GET /api/taverns/:id/characters/:characterId` (tavern members only) returns the profile, renders, the gear saved by the last equipment sync (plus `gearItemLevel`, its total item level), and the character's five latest posts in that tavern.
- **Refresh & rate limits:** characters are refreshed sequentially, oldest first. The scheduler refreshes anything older than `REFRESH_INTERVAL_MINUTES`. "Refresh levels" on a tavern only refreshes characters older than 5 minutes, and per-character refresh has a 2-minute cooldown.

---

## Project structure

```
tavern-tracker/
├── apps/
│   ├── web/                    # React + Vite frontend
│   │   └── src/
│   │       ├── pages/          # Login, Join, Taverns, TavernDetail, MyCharacters
│   │       ├── components/     # CharacterTable, AddCharacterForm, Layout, ...
│   │       └── api/            # Typed client + TanStack Query hooks
│   └── api/                    # Hono backend
│       ├── src/
│       │   ├── auth/           # Battle.net OAuth
│       │   ├── blizzard/       # Forever API client + mock
│       │   ├── routes/         # /auth, /api/me, /api/characters, /api/taverns, /api/invites
│       │   ├── schema.ts       # Idempotent Postgres schema
│       │   ├── sync.ts         # Character sync + stale refresh
│       │   └── index.ts        # Node server (local / self-hosted)
│       └── test/
├── netlify/functions/          # api.ts (HTTP) + refresh.ts (scheduled)
├── netlify.toml
└── package.json                # npm workspaces
```

---

## Roadmap

- [x] Battle.net OAuth login
- [x] Blizzard Forever API client with caching
- [x] Add characters (import or manual)
- [x] Create / join Taverns via invite code
- [x] Sortable character table
- [x] Scheduled refresh
- [x] Tavern activity feed (level-ups, gear, achievements)
- [ ] Verify Forever API response shapes against live data (parser is best-effort until the API is documented)
- [ ] Ownership check for manually added characters
- [ ] Roles and dungeon-planning filters

---

## Disclaimer

Tavern Tracker is a fan project and is not affiliated with or endorsed by Blizzard Entertainment. World of Warcraft and Battle.net are trademarks of Blizzard Entertainment, Inc.