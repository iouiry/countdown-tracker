# Details under the search bar

**Why:** read about a search result and decide whether to add it, without losing the search. Before this, clicking a result did nothing.

## Approaches

- **A. Details take the place of the results, with "Back to results" (picked by the user).** Full width, works on a phone, nothing jumps. Costs one click to get back.
- B. Expand under the clicked row: the other results stay visible, but it is cramped in two columns and pushes results down.
- C. Reuse the pop-up: nearly free, but it covers the search.

## Design

- The poster and title of a result open its details. Add stays on the row.
- Order: Back / Add, then poster, title, date and countdown, story, genres and credits, a small trailer, where to watch. Cast is only in "Full details", which opens the pop-up.
- The date is the watchlist's date (`/api/details?release=1`, or the saved item when it's on the list), so it doesn't change after Add. The results list still shows only the year.
- After Add, the details stay open and show your tags.
- Esc goes back to the results, a second Esc clears the search. Back restores the scroll position and focus.
- Typing or switching type closes the details.
- If the date can't be checked, the details still show, with a note.

## Not included

Search on the Discover page. Changes to the dates in the results list.
