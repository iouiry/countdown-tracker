<div align="center">

<img src="docs/screenshots/banner.png" alt="Countdowns: live release countdowns for movies, shows and games" width="100%">

<br>

**Never miss a release day again.** Track the movies, series and games you're waiting for, and watch the clock tick down to the second.

<br>

![Next.js](https://img.shields.io/badge/Next.js_16-0F1432?style=for-the-badge&logo=nextdotjs&logoColor=FFAA00)
![React](https://img.shields.io/badge/React_19-0F1432?style=for-the-badge&logo=react&logoColor=FFAA00)
![TypeScript](https://img.shields.io/badge/TypeScript-0F1432?style=for-the-badge&logo=typescript&logoColor=FFAA00)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-0F1432?style=for-the-badge&logo=tailwindcss&logoColor=FFAA00)
![License: MIT](https://img.shields.io/badge/License-MIT-FF001E?style=for-the-badge)

[**Features**](#-whats-inside) · [**Screenshots**](#-take-a-look) · [**Get started**](#-get-it-running) · [**How it works**](#-under-the-hood)

</div>

<br>

## 🎬 What's inside

| | |
|---|---|
| ⏱️ **Live countdowns** | Every title ticks down in days, hours, minutes and seconds, to midnight on release day in *your* timezone. |
| 🔍 **One search for everything** | Movies, TV and games from a single search bar. Add anything with one click. |
| 🎯 **Next up, front and centre** | The closest release gets a giant red hero card with a dial showing how much of the wait you've already survived. |
| 🌍 **Dates for your country** | Pick your country from the "Dates for" menu. Movies use local theater dates, and if a country has none yet the app tells you whose date it's showing. |
| 🗓️ **Honest dates** | "Q3 2027", "2027" or "TBA" when that's all anyone knows. Never a fake countdown. |
| 🔔 **Date-change alerts** | Release dates move all the time. The app re-checks every 12 hours and flags anything that slipped. |
| ✨ **Discover** | Browse popular upcoming movies, new series and the most anticipated games, and add them straight to your list. |
| 📱 **Works on your phone** | The same poster wall, two titles per row. |

<br>

## 📸 Take a look

<div align="center">

**Your next release, impossible to miss**

<img src="docs/screenshots/watchlist.png" alt="The watchlist: a red Next Up card with a countdown dial for Path of Exile 2" width="100%">

<br><br>

**Everything you're waiting for, side by side**

<img src="docs/screenshots/grid.png" alt="Poster grid of upcoming movies, shows and games, each with a red day-count sticker" width="100%">

<br><br>

**Discover what's coming**

<img src="docs/screenshots/discover.png" alt="The Discover page listing popular upcoming movies" width="100%">

<br><br>

**In your pocket**

<table>
  <tr>
    <td><img src="docs/screenshots/mobile.png" alt="Phone view: the Next Up countdown" width="300"></td>
    <td><img src="docs/screenshots/mobile-grid.png" alt="Phone view: the poster grid, two per row" width="300"></td>
  </tr>
</table>

</div>

<br>

## 🚀 Get it running

You need **[Node.js](https://nodejs.org) 20.9+** and two free API keys. It takes about five minutes.

**1. Grab the code**

```bash
git clone https://github.com/iouiry/countdown-tracker.git
cd countdown-tracker
npm install
```

**2. Add your keys**

Copy the template:

```bash
cp .env.example .env.local        # Windows PowerShell: Copy-Item .env.example .env.local
```

Then fill in `.env.local`:

| Key | What it's for | Where to get it |
|---|---|---|
| `TMDB_TOKEN` | Movies and TV | [themoviedb.org](https://www.themoviedb.org) → Settings → API → **API Read Access Token** |
| `RAWG_API_KEY` | Games | [rawg.io/apidocs](https://rawg.io/apidocs) → **Get API key** (free for personal use) |
| `IGDB_CLIENT_ID` + `IGDB_CLIENT_SECRET` | *Optional:* proper game box art | [dev.twitch.tv/console](https://dev.twitch.tv/console) → register an app (Confidential) |
| `RELEASE_REGION` | Default country for movie dates | `US`, `MA`, `FR`, `GB`… (you can change it in the app) |

> [!IMPORTANT]
> `.env.local` is gitignored. Keep your keys there, and never commit or share them.

**3. Launch**

```bash
npm run dev
```

Open **http://localhost:3000** and start adding titles. 🍿

> [!TIP]
> No keys yet? The app still opens and tells you which keys are missing.

<br>

## 🔧 Under the hood

- **Next.js 16** (App Router) + **React 19** + **TypeScript**, styled with **Tailwind CSS v4**.
- **Your keys stay on your machine.** Every API call goes through the app's own server routes, so keys never reach the browser.
- **Your list stays on your machine too.** The watchlist and settings live in `data/` (gitignored), so every copy of the app has its own list.
- **Data sources:** [TMDB](https://www.themoviedb.org) for movies and TV, [RAWG](https://rawg.io) for games, [IGDB](https://www.igdb.com) for game covers.
- **Tested date logic:** countdowns, time zones, daylight-saving edges and fuzzy dates are covered by unit tests ([Vitest](https://vitest.dev)).

```bash
npm test        # unit tests
npm run lint    # ESLint
npm run build   # production build
```

<details>
<summary><b>How are dates picked?</b></summary>

<br>

- **Movies:** the wide theatrical release in your country, then limited release. After the theatrical date passes, it switches to the digital release if that's still ahead. TMDB doesn't have local dates for every country, so if yours has none, the US date stands in and the card says so ("In theaters (US) · no MA date yet").
- **TV:** the next episode to air, or the premiere of the next season.
- **Games:** the earliest upcoming platform release. Games marked "to be announced" show **TBA** rather than a placeholder date.

</details>

<br>

## 🙏 Credits

Movie and TV data from [TMDB](https://www.themoviedb.org). This product uses the TMDB API but is not endorsed or certified by TMDB.
Game data and images from [RAWG](https://rawg.io). Game cover art from [IGDB](https://www.igdb.com).
Posters and artwork in the screenshots belong to their respective owners.

## 📄 License

[MIT](LICENSE). Fork it, remix it, make it yours.

<div align="center">
<br>
<sub>Built with way too much anticipation. ⏳</sub>
</div>
