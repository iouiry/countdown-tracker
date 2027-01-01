# Design rules

The user's taste, learned from their corrections. Each rule says why, and the comment under it keeps the date and the user's words. The design system itself (palette, type, tokens, signature elements) is described in CLAUDE.md under "Design system".

## Color

- **Every color in `components/` and `app/` is one of the user's palette: `#0F1432`, `#FFAA00`, `#FF001E`, `#F4F5FA`, `#E0001B`, preferably through its token (`paper`, `ink`, `accent`…).** The only exception is the particle and light colors of the Next Up scene's moods in `components/HeroScene.tsx` (fire, snow and rain need their own colors).
  Why: the design is built only from the user's palette. Enforced by `tests/palette.test.ts`.

## Layout

- **Lists of titles (watchlist sections, Discover, any new list) are always poster grids with titles side by side: 2 per row on a phone, up to 5–6 on desktop. Never one title per row.**
  Why: the user wants to see posters clear and big without scrolling a lot.
  <!-- 2026-12-08: "I would like them to be like listed next to each other… I need like to see the poster clearer, bigger… don't have to scroll down a lot" -->

## Imagery

- **Cover art is always the portrait poster or box art that shows the title's name: TMDB posters, IGDB covers for games. A landscape screenshot cropped to portrait is only a fallback when no cover exists.**
  Why: covers should look like the original posters.
  <!-- 2026-12-05: "the posters look weird… they don't have names. They don't look like the original posters… the movie ones are great… the game ones are not" -->

## Motion

- **Progress indicators (dials, bars, rings) are static: they show a value and never animate on their own.**
  Why: a progress bar that keeps emptying is distracting.
  <!-- 2026-12-06: "The progress bar keeps emptying until I don't know. It just looks distracting" -->
- **Everything else may move, continuously included: ambient effects, hover and pointer reactions, reveals and transitions are welcome.** Every animation must respect `prefers-reduced-motion` (reduce to no motion or a single still state).
  Why: the user wants the interface to feel alive.
  <!-- 2026-12-10: asked whether anything besides the hero scene may move continuously: "everything else should be able to move" -->

## Process

- **Before every big redesign (palette, hero, layout system, overall look), save the current design as an annotated git tag `design-<name>` and tell the user the restore command: `git checkout <tag> -- app/globals.css app/layout.tsx components/`.** Saved so far: `design-premiere`, `design-signal`, `design-guernsey`, `design-guernsey-v2`, `design-guernsey-v3`.
  Why: the user wants a way back if they don't like the new look.
  <!-- 2026-12-06: "Save this one in case I didn't like the change and I want to go back to it"; 2026-12-10: applies to "every big redesign" -->

## Copy

- **The README shows current screenshots of every main screen (`docs/screenshots/`). When a change alters how a screenshotted screen looks, retake those screenshots in the same piece of work.**
  Why: a README without screenshots looks dry; it should show how the app looks.
  <!-- 2026-12-08: "the README file looks a bit dry… have like screenshots of how the website or the page look like… cooler"; later approved retaking them -->
