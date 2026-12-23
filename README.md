# PokéBinder Studio v3.12.0

Track Pokémon TCG collections down to the printing, plan which binder pocket each card goes in, value everything in GBP, work out trades, and share want or trade lists as a link. Print binder guides and placeholder cards. Runs entirely in the browser and works offline once it's loaded.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page structure, styles and icons |
| `app.js` | Collections, binders, prices, sharing, stickers, storage and settings |
| `vendor.js` | The Vendor area: stock, selling, buying, trades and the ledger |
| `sw.js` | Service worker that handles offline mode and caches card images |
| `SECURITY.md` | Security review findings and what was fixed |
| `manifest.webmanifest`, `icon*.png`, `icon.svg` | Lets you install it as an app (PWA) |

## Hosting

Put all the files in one folder on any static host, and keep `app.js` next to `index.html`. GitHub Pages works and is the same pattern as Little Plates. The app needs HTTPS for offline mode and install. If you open `index.html` straight from disk it still works, but there's no service worker, so no offline mode or install.

## Using it

1. **Add cards**: search by artist, set or card name, or by **printed code**: type what's at the bottom of the card, e.g. `PBL 42, MEW 1, SVI 107/198`, which is handy for sorting a pile of pulls. There's also an advanced [Lucene query](https://docs.pokemontcg.io/api-reference/cards/search-cards) option. Untick anything you don't want, then add the cards to the current collection or a new one.
2. **Tick cards off**: tap a pocket in Binder view or a row in Checklist view. Ticking means "I have one".
3. **Card details** (ⓘ): log how many copies you have of each printing (normal, reverse holo, holo, 1st edition), plus condition, the price you paid and the date. Extra copies become **spares**. This panel also shows the exact binder position and lets you copy the card to another collection or remove it.
4. **Collection settings** (pencil icon): set the pocket layout (4, 9, 12 or 16), the binder order (release date, Pokédex number, set, name) and whether each set starts on a new page. Tick **Master set** to give every printing its own pocket. The app works out which printings exist from the price data and fetches it if needed.
5. **Overview**: a chart of collection value over time (one point per day from the prices you've fetched), plus completion and cost to complete for each set.
6. **Trades**: your spares with their values, **Share trade list** and **Share want list** links, and a trade calculator. Add what you'd give (from your spares) and what you'd get (search by name or printed code) to see who comes out ahead at current GBP prices. **Apply** updates your quantities, with undo.
6a. **Price stickers** (Trades → Price stickers, or Print → Price stickers):
   - **Cards:** pick your spares, the cards in the calculator's "You give" list, or whatever's in the current view. You get one sticker per spare copy, or one per card.
   - **Pricing:** prices start at the GBP market price. You can apply a % of market, rounding (10p, 50p, £1 or .99) and a minimum price. Type a price on any row to override it, and the app remembers it.
   - **What's on each sticker:** card name, printing (e.g. a REVERSE HOLO tag), set code and number, the price, plus your stall name and logo if you set them. Logos are converted to black and white.
   - **A4 sticker sheets:** Avery L7160, L7159, L7163 or L7651. Print from your device at A4, 100% scale. You can start part-way down a used sheet (the app remembers where you stopped) and nudge the layout in mm to line it up. **Do a test print on plain paper first.**
   - **Bluetooth label printers** (NIIMBOT, Phomemo…): iPhones don't let websites connect to Bluetooth printers, so the app makes one black-and-white PNG per sticker at 203 dpi in your label size (50×30 mm, 40×30, 40×20, 30×15, 60×40 or custom). Tap **Share images** → Save Images, then print them from the printer's app.
7. **Filters** (set, status including **Spares**, rarity, text) apply to every view, and you can carry them into export and print.
8. **Print**: binder guide (a pocket map with tick boxes), placeholder cards (true 63 × 88 mm, 9 per A4, print at 100% scale) or a checklist.
9. **Export and share**: a **share link** (a read-only page anyone can open, with your list packed into the link itself so nothing is uploaded), a CSV with page, slot, printing, quantity, spares, condition, paid and price columns, a text list, or JSON. **Full backup and restore** is how you move data between devices. A merge combines matching collections.

## Vendor (selling at trade shows)

The **Vendor** tab is separate from your binders. Collections are your personal cards; **stock** is what you're selling.

- **Stock:** add cards by name or printed code, with quantity, condition, cost each and an optional asking price. Cards in stock are grouped by card, printing and condition, and the cost is averaged when you add more copies. **Move spares** takes the spare copies out of the current collection and puts them in stock, keeping their condition and what you paid as the cost. The copy in each binder pocket stays where it is.
- **Asking price:** your own price if you've set one; otherwise the **selling rule** (% of market, rounding and minimum, set in Price stickers). Price stickers print from stock by default, and a price you type on a sticker becomes that card's asking price.
- **Sell:** add cards from stock to a sale, adjust prices per card or set a bundle total, choose Cash, Card or Other, then **Complete sale**. Stock goes down, the sale is logged, and you can undo it.
- **Buy:** search the customer's cards. The offer starts at your **buy %** of market, rounded down, and you can change any line. **Complete purchase** adds the cards to stock with what you paid as their cost.
- **Trade:** give cards from stock, get the customer's cards, and compare the values in GBP. When you apply it, the cards you get take on the cost of what you gave, split by market value, so profit stays accurate when you later sell them.
- **Ledger:** every sale, purchase and trade with time, payment method, profit per sale, and takings by method. It also shows how much cash you took in versus paid out, for Today, the last 7 days, this month or all time. Mistakes are **voided** rather than deleted: the entry stays crossed out, it's left out of the totals, and its stock changes are reversed. Both stock and ledger export as CSV.
- **Online first, offline fallback:** when you add a card to a sale, offer or trade, the app re-checks its price if it's more than an hour old and labels it "live". With no signal it uses the last price it saved and labels it with that date. Searches fall back to cards already saved on the device.
- **Share:** shares your stock as a "Cards for sale" link with asking prices.
- **Languages (Vendor only):** every stock card, offer line, trade line, sale and ledger entry carries a print language (English, Japanese, German, French, Italian, Spanish, Portuguese, Dutch, Polish, Korean, Chinese). Under **Stock → Languages & pricing** you set what each language is worth as a % of market, because the free prices come from English-language listings. Those % values feed into stock value, asking prices, buy offers and trades. You can also set the default language for new cards. Stickers show a boxed language code (e.g. **JP**) for anything that isn't English. Language is also included in the CSVs and share links. Collections ignore language on purpose, because the artwork is the same in any language.
- **Japanese limitation:** cards are looked up in the English card database. A Japanese copy is logged against its English equivalent, so its sticker shows the English set and number. Japan-only cards can't be found yet.

## Design decisions (deliberate trade-offs)

- **Binder positions are always based on the whole collection**, never the filtered view. If you filter to "Needed", a card's page and slot stay where they really are in the binder.
- **Quantities are the source of truth.** A tick is shorthand for "one copy of the main printing", and unticking sets that printing to zero. Undo is offered on bulk changes.
- **Spares count from what fills the binder.** In a normal binder, the first copy of any printing fills the pocket and the rest are spares. In master-set mode, each printing fills its own pocket. Copies carried over from older versions show as "Unspecified" and count towards the main printing.
- **Prices paid are per copy, per printing**, not per individual card. Gain or loss only counts copies where you've entered a price paid.
- **Owned cards are tracked per collection.** The same card can be in your artist binder and your Pokédex binder, and you might physically have it in only one. If you own it in another collection, a blue dot shows on the card and the info panel names that collection.
- **Ticking a card doesn't take it off screen straight away**, even when you're filtered to "Needed". Otherwise cards would disappear as you tap them. The list catches up on the next filter change.
- **Your data lives only in this browser (IndexedDB).** There's no server and no account. The app reminds you to back up once you have more than 50 ticks.

## Missing artist credits and TCGdex

The Pokémon TCG API has **no artist** recorded for about 1,600 cards, including whole recent sets (Stellar Crown, Surging Sparks, Prismatic Evolutions, Journey Together, Destined Rivals, Mega Evolution, Perfect Order) and scattered cards elsewhere. An artist search on that API alone can never find them.

**How the app fills the gap:**

- **TCGdex (on by default).** On an artist search, the app also asks [TCGdex](https://tcgdex.dev), a second open community card database, for every card it credits to that artist. TCGdex's set codes are converted to the Pokémon TCG API's (a built-in table, with fallbacks for new sets). The full card is then fetched from the Pokémon TCG API, so images and prices still come from there.
  - A card is only added if the **name matches on both sides**.
  - Cards found this way show a "via TCGdex" badge, and CSV exports have `artist_source = TCGdex`.
  - If the two databases name **different artists** for a card, it appears unselected with the API's artist shown, so you can decide.
  - TCG Pocket (digital-only) cards are ignored.
  - Results are cached for 7 days. You can turn this off in Settings.
- **Pick by eye (optional fallback).** Tick "Also list every card with no artist credit" to list all uncredited cards from the sets in `CONFIG.uncreditedSets` (editable in Settings). Cards you add from there get the artist you searched for.
- **Manual edit.** Any card's artist can be changed from its ⓘ panel.
- **Credits never get wiped.** An artist from TCGdex or from you survives later syncs and price refreshes. If the Pokémon TCG API later credits the card itself, its credit takes over.

**Checked 6 November 2026** against snapshots of both datasets: TCGdex credits 212 physical Yuka Morii cards, and every one matched a Pokémon TCG API card. That's 205 already credited by the API, plus 7 that only TCGdex credits: Chewtle and Meltan (Stellar Crown), Applin (Surging Sparks), Karrablast (Journey Together), Smoliv (Destined Rivals), Helioptile (Mega Evolution) and Mankey (Pitch Black). The live APIs may be slightly newer than these snapshots.

## Card data (v3.0): TCGdex first

- **Why:** the Pokémon TCG API stopped updating in September 2026 (its last set is 30th Celebration). TCGdex is actively maintained, covers new sets within days, and has Japanese data with Cardmarket prices.
- **English searches:** artist and card-name searches still ask the Pokémon TCG API first (complete and fast for older sets), then add anything only TCGdex has, tagged **TCGdex**. Searching a set the old API doesn't know (e.g. Delta Reign) goes straight to TCGdex. If the old API is down, searches fall back to TCGdex after about 6 seconds.
- **Other languages:** pick Japanese, Korean or Chinese in the Add cards dialog. Search by artist, set (name or code, e.g. `SV3`) or card name. English Pokémon names work (it looks up the Pokédex number); Trainer cards need the Japanese/Korean/Chinese name. Printed-code and Advanced searches are English-only.
- **Coverage:** Japanese is well covered, with images and Cardmarket prices for most cards. Korean and Chinese data on TCGdex is sparse, and Cardmarket has almost no Chinese prices, so those usually stay as custom cards with no price.
- **Card IDs:** English cards in sets the old API has keep its IDs (e.g. `swsh8-80`), so nothing in existing collections changes. Newer English cards use TCGdex IDs (`me06-086`); other languages are prefixed (`ja-SV3-118`).
- **Match custom cards:** a collection with custom cards shows a banner above the Checklist. **Match to TCGdex** swaps each custom card for the real one, keeping quantities, condition and price paid:
  - English: matched on set name + card number, with the name checked.
  - Japanese/Korean/Chinese: matched on Pokédex number + card number, and only when exactly one card fits.
  - Anything unmatched stays custom, with the reason listed under the banner. Run it again later as TCGdex adds cards.

## Deals (v3.1)

The **Deals** panel at the top of **Overview** scans the current collection for good moments to buy. Its settings are saved with each collection:

- **Scan:** needed cards (default) or all cards.
- **Flag drops of:** 5–30% (default 10%).
- **Ignore under:** skip cheap cards (default £1), where averages swing on one sale.
- **Compare Japanese prints:** also look for a Japanese card of the same Pokémon by the same artist, and flag it when it's cheaper by at least the threshold.

What gets flagged, biggest saving first:

- **▼ 7-day average below the 30-day average:** prices are dipping.
- **▼ Trend under the 30-day average:** a slower, steadier dip.
- **Japanese print … less:** the same-artist Japanese card costs less. It is usually the same artwork but not always, so check before buying.
- **⚠ A copy is listed at £x:** the cheapest listing is under half the trend. It's any condition (often Poor), so it's shown as a prompt to check, never as a deal on its own.

**Limits:** these are Cardmarket-wide averages from its hourly price guide, not individual listings, so condition, seller country and postage aren't accounted for. Cards that rarely sell can show big swings. The first scan of a large collection takes a minute or two; Japanese lookups are cached for a week.

## v3.12.0: simpler screens, price corrections, trading from a shared list

- **Offline mode restored.** v3.11.1 to v3.11.4 were packaged with an empty `sw.js`, so the app didn't work offline. Saved data wasn't affected. Packaging now fails if any file is empty or the version numbers don't match, and offline loading is tested.
- **Less above the content.** On a phone, totals and filters used to fill the first screen of every view. Binder and Checklist now have one progress line (tap it for the full figures) and a search box, with set, status and rarity behind **Filters**. The full figures live on Overview → Summary only, and Overview always covers the whole collection, whatever filters are set. Vendor tabs start with their search box; today's totals are in Ledger and in one line on Stock.
- **⋯ menu (phones).** Refresh prices, open a shared list, share / export / back up, print, collection settings, new collection, app settings. On Vendor, **+** adds to stock instead of to the collection.
- **Card details.** Price and copies first; corrections, price tables, target price, card info and printings are folded sections.
- **Correct any price.** The "your value" box that Poké Ball / Master Ball versions had now works for every printing of every card (`pp` on the card). It overrides all feeds everywhere, is marked blue, and Deals and "best value" ignore that printing's feed trends. You can also paste the right Cardmarket product page (`cmUrl`, www.cardmarket.com only). If two different cards in a set carry the same Cardmarket product id, the details say so. That check only sees cards saved on this device, and can't spot two ids that are simply swapped.
- **Trade from a shared list.** Open a PokéBinder link and the cards you need (or, for a want list, the ones you can offer) are ticked; one button fills Vendor → Trade, or Buy at the seller's price. Opening someone's two lists in turn fills both sides. On iPhone, tapped links open in Safari, which can't see the home-screen app's data, so use **⋯ → Open a shared list** and paste.
- **Where cards go.** Each incoming trade or purchase line shows a destination: the collection with an empty pocket for that printing, otherwise Stock. One copy fills the pocket and extras go to stock. Voiding reverses it. Previously everything went to stock.
- **Turning pages.** One page at a time on a phone (swipe), a two-page spread on wider screens (arrows or arrow keys). **All pages** brings back the scrolling view. No animation with Reduce Motion.
- **Known limits.** Shared lists match by exact card, so a Japanese print isn't matched to an English card you need. Shared links don't carry condition, so incoming cards start as NM.

## v3.11.4: diagnostic for same-name cards in a set

- The card's **Data** button now also lists the app's stored ids (Cardmarket, TCGplayer, TCGdex), the Cardmarket product the price record belongs to, and every other card with the same name in the same set with the ids TCGdex gives it. Added to diagnose Unbroken Bonds Venonat 10/214 opening Venonat 9/214 on Cardmarket.

## v3.11.3: live TCGplayer prices

- **Where the numbers come from.** The main price is Cardmarket's price guide (trend by default) read from TCGdex, matched to your card by set + number + name and converted from EUR at the ECB rate. Cardmarket is the European market, where common cards often trade for a few pence. TCGplayer is the US market, where the same common can be worth around a dollar. The two figures are different markets, not a matching error.
- **Bug:** the TCGplayer figure came from the Pokémon TCG API, which has stopped updating, so it could be months or years old.
- **Fix:** TCGdex's own TCGplayer prices (market price per printing, USD) are now read on every refresh and replace the old figure. Card details show TCGplayer in USD and GBP for the printing you're looking at, and flag a figure as old if it hasn't been refreshed yet. With Settings → price source set to TCGplayer, every value uses these live figures.
- **Not verified:** field names other than `marketPrice` (`midPrice`, `lowPrice`) are used only as fallbacks; check with the card's Data button if a figure looks wrong.

## v3.11.2: TCGplayer links pinned to the right card

- **Bug:** the TCGplayer link searched name + set ("Venonat Lost Origin"). Where a set has the same Pokémon more than once, the search lists all of them and the top hit could be the wrong card. Prices inside the app weren't affected: they are matched by card id, not by searching.
- **Fix:** TCGdex gives each card's TCGplayer product id, so the link now opens that product page directly (Poké Ball / Master Ball patterns open their own product when they have one). The id is stored as `tcpId` and filled in on the next price refresh for cards you already have.
- **Fallback:** with no product id, the search is name + number/printed set total, e.g. `Venonat 10/196` (the set total comes from TCGdex's official card count or the Pokémon TCG API's printedTotal). With no set total it uses name + number + set name. Not verified: how well TCGplayer's own search matches the "10/196" form; the product link avoids relying on it.

## v3.11.1: a better Cardmarket model, and buying for card value

- **What your checks showed.** Seven Shopping Wizard checks (1–17 cards) had two clear patterns the v3.11.0 model missed: cheap cards stop getting cheaper (a 6p guide card still cost about 50p), and postage is roughly £1 a card, because the Wizard buys cheap cards from different sellers.
- **New model.** Card cost = max(guide, minimum) × multiplier; postage = per-order amount + per-card amount. The minimum and multiplier are fitted to minimise log error across your checks (the minimum can be overridden); postage is a straight-line fit once there are three checks of different sizes. Uses the last 12 checks with the same price figure. On your seven checks the average error of a basket total fell from about £3.80 to about £2.00. The single-card check (£4.39 guide → £2.58) remains the worst fit, probably because a quick-paste line lets the Wizard pick a cheaper version.
- **Why £10 buys about £3 of cards.** That's real, not a bug: with about £1.90 per order plus £0.81 per card in postage and a minimum card cost of about £0.52, six cheap cards cost about £3 and their postage about £7. "Most cards for the money" maximises the number of cards, which maximises postage.
- **Most card value (least postage).** A new order option picks the cards that put the most card value in the basket for the budget (exact knapsack in pence; dearest-first fallback for very large lists). With postage on, if it would add at least 25% more card value, the Shopping list says so and offers a Switch button. Cards where postage costs more than the card are marked "postage costs more"; those are better bought at a show or in a bulk lot.

## v3.11.0: simpler Overview, Cardmarket-matched budgets, vendor search against what you hold

- **Overview sections.** Overview now has tabs: Summary (tiles for Deals and the Shopping list, value chart, sets), Deals, Shopping and Reprints. The tab you used last is remembered. The Shopping list leads with the budget box and the Send to Cardmarket button; order, set and language options are folded under Options.
- **Why budgets didn't match Cardmarket.** The app priced lists at Cardmarket's *price guide* (trend), which is a market-wide average. A real basket costs more: fewer sellers ship to the UK, cheap cards sit at sellers' minimum prices, and every seller adds postage. The app can't see individual listings (Cardmarket's API is closed), so it can't reproduce the Shopping Wizard.
- **Fix: calibrate from the Wizard.** After sending a list, type in what the Wizard quoted (cards and postage) under *Match Cardmarket's real prices* (in the Shopping list, and at the bottom of the Send dialog; the card count and app estimate are prefilled). The app learns a card multiplier and postage per card, pooled over your last five checks made with the same price figure, and applies them to the Shopping list, the budget fit, the Summary tile, the copied list and the To complete tile. Budgets include postage by default (untick *Include postage* to see cards only). Optional *Minimum per card* raises very cheap cards to a floor before the multiplier.
- **Seeded check.** Your 1 Dec 2026 report (17 cards, £9.96 here → £15.60 + £12.00 postage on Reduce Price) is loaded once for existing installs as the first check. Delete it in the list if you'd rather start clean. The Reduce Shipments figure you also quoted (£33 + £16) was higher overall, so it isn't used.
- **Deliberate trade-off.** The model is one multiplier plus a flat postage per card. Real postage depends on how many sellers the Wizard picks, and markups are bigger on very cheap cards than dear ones. It gets more accurate as you add checks; it will never be exact.
- **Vendor search against your holdings.** Buy, Trade-in, Check and Add stock searches show tags (Needed · collection, Owned · spares, In stock ×n) and list those cards first. Cards already in your collections or stock appear instantly and work offline. The Buy offer % and rounding are folded under *Offer* so the search comes first.
- **Sell spares directly.** On Sell and Trade, the search box also lists matching spare copies in your collections. Tapping Sell moves one spare into stock and adds it to the sale (with Undo).

## v3.10.0: other-language codes and stock export

- **Printed-code search in other languages.** Set the Language box to Japanese, Korean or Chinese and type the code as printed (`SV2a 151/165`, `S12a-100`). The code is matched against TCGdex's own set ids for that language; zero-padding and case don't matter. On English, codes English doesn't know are tried against Japanese, Chinese (Traditional, then Simplified) and Korean. The Vendor "Add stock" search does the same.
- **Set codes list.** Under the search box, "Set codes for this language" shows every id TCGdex uses, so you can check what to type.
- **Unverified:** TCGdex's non-English set ids were not checked against real printed codes (TCGdex can't be reached from where this was built). If a code you can read on a card is rejected, open the Set codes list for that language and tell me what it shows.
- **Export stock.** Vendor → Stock → Export… lets you tick one or several expansions, then download a CSV (cost and prices optional), a text list grouped by set, or a share link (asking prices only, never cost).
- Not built: a camera scanner. On iPhone, long-press the code box and use the built-in text scan instead (untested here).

## v3.9.8: new sets get TCGdex prices
- **Bug:** cards found by printed code come from the Pokémon TCG API, which has no prices any more. They're linked to TCGdex (prices, holo / reverse, patterns) through a built-in table of set ids that ended at Pitch Black (ME05). Delta Reign (ME06) cards were never linked, so they showed Normal only and no price.
- **Fix:** a set missing from the table is now found in TCGdex's set list by name (or id pattern, me6 → me06) and remembered. If the saved list is over an hour old and doesn't have the set, it's downloaded again, in case TCGdex has just added it.
- Cards you've already added fix themselves on the next Stock *Refresh prices* (or binder refresh, or a Check look-up).

## v3.9.7: polish
- **What's new:** after an update, a short card lists what changed since the version you last opened (up to three releases). It's skipped on first use. Edit `WHATS_NEW` at the top of the patterns section in app.js each release.
- **Undo instead of "Are you sure?":** deleting a collection, removing stock and voiding a ledger entry now happen straight away with an Undo button (7 seconds). Reset everything, replacing from a backup, and reloading the app still ask first, because Undo can't bring those back.
- **Screen changes ease across** (bottom navigation and vendor tabs) using the browser's View Transitions, in Safari 18+ and Chrome. Older browsers, and Reduce Motion, get an instant change.
- **Completion celebration:** filling the last pocket of a collection gives a one-second burst from the progress ring and a message, once per session. Reduce Motion shows the message only.
- Deliberately not added: count-up numbers, theme sweep, command palette, animated re-sorting and container queries. They add motion or code without helping you collect or trade on a phone.

## v3.9.6: Japanese copies at Japanese prices
- Cardmarket keeps Japanese and European printings apart, patterns included ("White Flare JP: Additional" vs "White Flare: Additional"), and their prices differ a lot.
- **A Japanese copy of an English card** (binder copy, stock lot, purchase or trade-in set to Japanese) is now valued at its matching Japanese print: same Pokémon, artist and rarity tier, found on TCGdex. Poké Ball / Master Ball copies use that Japanese print's own pattern product. Your sticker rule and buying % apply to that price; the language % is not applied on top.
- When there's no Japanese match, it falls back to the English price × your language % as before.
- Matches are looked up when you refresh prices (binder or Stock), and straight away when you switch a purchase, trade-in or stock lot to Japanese. Cards added from a Japanese set were already priced from their own Japanese products.
- Other European languages (French, German …) are sold under the same Cardmarket product as English, so they keep the English price × your language %.

## v3.9.5: crossed Cardmarket listings fixed automatically
- Your Data pastes showed TCGdex has Cardmarket's Poké Ball and Master Ball the wrong way round on many White Flare cards (Vanillish, Simisear, Heatmor, Swadloon), while TCGplayer agrees with the rarity order. Some cards are fine (Sewaddle, Servine, Snivy).
- **Automatic correction:** when both Cardmarket and TCGplayer price both patterns and the crossed pairing fits at least 4× better than the straight one, the app uses Cardmarket's listings swapped (link and price). The button shows **Auto-fixed ✓**.
- **Override:** tap the button to turn the correction off (or on) for one card; tap again to go back to automatic. Without TCGplayer prices (Japanese cards) there's nothing to cross-check, so those keep the amber warning and the manual button.
- Hand swaps set in v3.9.4 are reset to automatic once, where TCGplayer can cross-check (your Servine swap was undoing correct data).

## v3.9.4: pattern data fixes
- **Cards read by an older version are re-read.** Prices are normally re-checked at most once an hour; cards last read before pattern detection existed now re-read straight away, so their Poké Ball / Master Ball versions appear on the next refresh or look-up.
- **Missing half of a pair:** when TCGdex lists only one pattern for a card, the vendor screens offer both, so a trade isn't blocked by a gap in TCGdex's data. The missing one has no market price; type a value. Binder pockets still follow TCGdex exactly.
- **Swapped? button** (next to a pattern value): swaps a card's Cardmarket link and price for Poké Ball and Master Ball (Cardmarket only). Automatic from v3.9.5.
- **Data button** (and *TCGdex data* in a card's details) copies that card's raw TCGdex version list, with product numbers and prices, for reporting problems.

## v3.9.3: market prices for patterns
- Check v2 showed every Poké Ball / Master Ball pattern is its **own product on Cardmarket and TCGplayer**, with its own prices in TCGdex.
- **Which figure:** Cardmarket's *foil* columns. Sellers list patterns as foil, so the plain columns are thin or nonsense (Master Ball Exeggutor: plain trend €0.25, foil trend €6.50, TCGplayer $9.93). Your *Price figure* setting (trend / 30-day / 7-day) applies; with *Price source* set to TCGplayer, its market price is used first.
- **Mix-up warnings (amber dot):** some listings look swapped. White Flare Swadloon is €14.71 Poké Ball / €0.36 Master Ball on Cardmarket but $0.36 / $15.93 on TCGplayer, and Japanese 151 Ivysaur has Poké Ball far above Master Ball. A pattern is flagged when Cardmarket and TCGplayer are more than 3× apart, or a Poké Ball is priced well above the same card's Master Ball. Check those before trading and type a value if needed.
- **Your value still wins.** Clear it to go back to the market price.
- Prices arrive with the normal refresh (binder *Refresh prices*, Stock *Refresh prices*, or opening a card).

## v3.9.2: patterns detected from TCGdex
- The check came back YES: TCGdex lists Poké Ball / Master Ball versions as their own entries (`foil: "pokeball"` / `"masterball"`) in Prismatic Evolutions, Black Bolt, White Flare and Japanese 151. Holo-only cards (the ex cards) have none.
- **Detection:** on the next price refresh, cards pick up their pattern versions from TCGdex. On the vendor screens a card TCGdex has data for offers exactly the patterns it has; cards without TCGdex data still fall back to offering both on 2023-on cards.
- **Master sets:** new per-collection option *Include Poké Ball and Master Ball pockets* (under the master-set option). Off by default, so existing master sets don't suddenly gain hundreds of pockets.
- **Cardmarket button** beside a pattern value when Cardmarket has a separate product for that pattern (Japanese 151 does). It opens that exact product.
- **Japanese 151 fix:** these cards were credited with a plain reverse holo because Cardmarket's foil column was read as "a reverse exists". When TCGdex says a card's only foils are patterns, that's no longer inferred.
- **Check v2** (Settings → Diagnostics) now lists every version of each card with its Cardmarket and TCGplayer product numbers, says whether each pattern has its own product or shares the plain card's listing, and prints each pattern's full price record.

## v3.9.1: TCGdex pattern check
- **Settings → Diagnostics → Check TCGdex for pattern data…** pulls the first three cards of Prismatic Evolutions, Black Bolt, White Flare and Japanese 151 (SV2a) from TCGdex. It reports each card's version flags, its detailed versions list, its price keys, and anywhere "Poké Ball" or "Master Ball" appears. The first line gives a YES/NO verdict; **Copy results** puts the whole report on the clipboard. Read-only: nothing in your collection changes.

## v3.9: Poké Ball and Master Ball patterns
- **Two new versions:** Poké Ball and Master Ball (tags PB / MB). Add them to any card in its details (*Add printing*); in master-set mode they become their own binder slots.
- **On the vendor screens** (Check, Buy, Trade, stock editor) every Scarlet & Violet-era card (released 2023 on) offers both patterns, so you can log one at a table without going to the binder first. Trade-in lines now have a version picker too.
- **Prices: you set them.** No free feed prices patterns separately. TCGdex's Cardmarket figures are a single "foil" price shared by every reverse, so the app never borrows the plain reverse price (that would undervalue a Master Ball). Type a value in £, or paste PriceCharting's dollar figure with a $ (e.g. `$11.06`) and it is converted at the current $ rate. A blue dot marks a value you set; it is shared by binders, stock, offers and trades.
- **PriceCharting button** next to every pattern value (and on the Check card for other versions) opens PriceCharting's search for that card and pattern, which goes straight to the product page.
- **Share links** carry patterns. Older versions of the app open the same link and show those cards as Normal.
- **Send to Cardmarket** leaves patterns out and says how many, because a pasted line can't pick a pattern.
- Why not scrape PriceCharting? Its data is sold under licence (paid API, internal use only), and page-to-API tools such as api-anything need a computer or server running alongside the app, which an iPhone PWA on GitHub Pages doesn't have.

## v3.8.3: show prep
- **Refresh prices** on Vendor → Stock re-checks every stock card on Cardmarket (via TCGdex), with progress on the button. Lots that follow your sticker rule re-price themselves; prices you set by hand are kept, and the toast tells you how many have moved so you can review them in Needs attention.
- **Move spares** now opens a picker instead of moving everything. Each spare is listed by value with its own quantity (defaults to all), plus All / None. The button shows how many copies and their market value. Undo works as before.

## v3.8.2: clear vendor data on its own
- **Clear vendor data…** is in Vendor → Stock and in Settings → Storage. Tick what to clear:
  - **Stock for sale** (ticked by default). Removes every lot. Nothing is recorded as sold.
  - **Sales & purchases ledger** (unticked by default). Download the ledger CSV first if you need it for your records.
  - **Open sale, purchase and trade lists** (ticked by default).
  - **Vendor settings** (unticked by default). Resets buy %, rounding, language adjustments and the stale-stock thresholds. Your sticker rule is kept.
- Collections, binders and card data are never touched. Undo is available straight after clearing.
- Fix: the vendor screen was 30px wider than an iPhone because the tab strip and the online note didn't fit, so the page drifted sideways. The tab strip now scrolls on its own and the page stays at screen width.

## v3.8.1: wants lists of up to 50 cards

Cardmarket's Shopping Wizard only accepts wants lists up to a limit. Its own announcements mention 20 cards, later raised to 50; separately, wants lists hold 150 unique items. A 65-card list failed, so **Send to Cardmarket** now splits the list into wants lists of at most **50 cards** each. Each part has its own paste block, and the cards to add individually are allocated to a part too. The limit is adjustable in the dialog (5–150) if Cardmarket changes it.

Run the Shopping Wizard on each list. It only combines sellers within a list, so shipping may be a little higher than one big order would be.

## What's new in v3.8: identical reprints

Overview → **Identical reprints** → **Check this collection** finds the same card reprinted in another set (e.g. Numel, EX Dragon 69 and EX Trainer Kit Latias 5) so you only need one.

- **Identical** means the same name, artist, type, HP, abilities and attacks (including damage), and the same rarity type, so a Full Art and a Rainbow are never merged.
- **Anything different is kept,** and listed with the reason. For example, Shelgon in Dragon 41 vs Dragon Majesty 43: type Colorless vs Dragon, HP 70 vs 80, different damage.
- **Excluding:** identical pairs are ticked; **Exclude** removes the reprint from the collection. The app keeps the copy you own, otherwise the earliest release. Copies, condition, price paid, language and target price move to the card kept. Undo is available, and **Restore** puts an excluded card back.
- **Excluded cards stay out of your way.** They start unticked in artist searches (labelled "Reprint, excluded"), the new-card watch treats them as already in the collection, and they no longer appear in Cost to complete, Deals or Send to Cardmarket.
- **Card text** (type, HP, attacks) comes from TCGdex, one request per card, only for cards that share a name and artist with a card from another set. It's remembered, so later checks are instant. Cards TCGdex can't describe are never merged.
- **Prompt:** after adding cards that might be reprints, the "Added" message offers **Check reprints**.

## What's new in v3.7: Send to Cardmarket

Cost to complete has a **Send to Cardmarket** button. It sends the cards within your budget, or every card if no budget is set.

Another website can't fill your Cardmarket basket, so the route is a Cardmarket **wants list** followed by its **Shopping Wizard**. In the Wizard, choose **Reduce Shipments** for fewer sellers, or **Reduce Price** for the lowest total. There are two ways to build the list:

- **Exact versions (best for artwork lists):** "Your cards" lists each card with its set and number. **Open** goes to that exact card's Cardmarket page so you can add it to the wants list there. Opened rows are ticked so you keep your place. Cards without a direct product link open a search instead.
- **Quick paste:** the list is formatted the way Cardmarket accepts it for Pokémon (`1x Name Ability Attack…`), split into blocks of 150 lines. Tested in v3.6.1: set codes and plain names are rejected. **Pasted lines aren't pinned to a set.** Cardmarket matches "this card, any expansion" and may show a Japanese print as the sample picture, so edit each entry to the right set before running the Wizard.

Wants entries accept any language unless you set one, so the Wizard may pick French or German copies if they're cheapest. Set English or Japanese only if you prefer. Japanese picks from "Any language" are marked so you can set the Japanese expansion. The temporary paste-test tool from v3.6.1 has been removed.

**v3.7.1:**
- **Rejected lines.** Cardmarket only matches its own spelling of attack names. In a 62-card test, 58 matched and the 4 rejections involved an older spelling ("Solarbeam"), the δ symbol, a hyphenated attack name and one Larvitar. Paste the red lines into **Some lines went red?** and the app makes alternatives to try: symbols removed, older spellings modernised, hyphens changed, and each attack on its own. Lines that match twice just show as "already added".
- **v3.7.2: card names now match Cardmarket's.** Cardmarket adds things to card names that TCGdex leaves out: the level on Diamond & Pearl-era cards ("Larvitar LV.13") and "Delta Species" after δ ("Ekans δ Delta Species"). TCGdex has no levels, so the app checks the Pokémon TCG API once for each card from 2007–2010 and remembers the result.
- **v3.7.3: the same card from several sets** (same name and attacks, e.g. a card and its reprint) is left out of the paste and listed under **Add these individually**, with an Open link for each set. A pasted line can't name a set, so Cardmarket would merge them into one "2x any version" entry. The normal and reverse holo of the same card still share one "2x" line in the paste.
- **Lines marked ⧉** cover more than one different card with the same name and attacks; set each version separately on Cardmarket.

## What's new in v3.6

- **Cost to complete has two orders** (saved per collection):
  - **Most cards for the money** (default): cheapest first, so a budget completes as many slots as possible.
  - **Best value now**: cards trading furthest below their own 30-day average come first. Cards that jumped this week (7-day average 15%+ above the 30-day) go last, marked "Wait". Below the Deals minimum price there's no trend signal (one sale moves the average), so those cards are simply cheapest first.
  The budget is filled in list order, skipping any card that doesn't fit.
- **Any language** (option): each needed card can be filled by the matching Japanese print when it's cheaper. "Matching" uses the same rule as Deals: same Pokémon, same artist and same rarity type. The Japanese card's picture is shown so you can confirm the artwork. Reverse holo and 1st edition slots stay English, as Japanese sets don't have like-for-like versions. Turning the option on looks up Japanese prints straight away for up to 60 cards; larger collections get a "Check the other N" button. Results are cached for a week.
- **Copies record a language.** Each printing in a card's ⓘ panel has a language (default English). A copy in any language counts for the slot. A Japanese copy is valued at its matching Japanese print when one is known. Other languages use the card's Cardmarket price, because the price guide doesn't split prices by language. The language shows in CSV exports, and carries over when spares move into Vendor stock.
- **Limit:** one language per printing per card. If you hold an English and a Japanese copy of the same printing, pick the main one.

## What's new in v3.5

**Collectors**
- **New-card watch.** In a collection's settings, set "Watch for new cards by artist" (a collection created from an artist search follows that artist automatically). Once a day, when you open the app, it checks TCGdex and tells you about cards by that artist that weren't there before; **Review** runs the artist search with cards you already have hidden. Overview shows the watch with **Check now**. The first check records what's there, so you're only told about cards added after that; it also says how many TCGdex cards by that artist aren't in the collection.
- **Cost to complete** (Overview): needed cards cheapest first, with the total, a set filter and a budget box ("£50 buys the cheapest 23 of 41", highlighted). **Copy buy list** copies the cards within budget as text.
- **Since you last looked.** If you've scanned Deals for a collection before, it re-checks once a day when you open the app and shows a banner when targets are hit or new deals appear. Untick "Re-check once a day" in Deals to stop it. This only happens when the app is opened; notifications while it's closed would need a server.

**Vendors**
- **Check tab** (first in Vendor): type a printed code or name, see market, your selling price (sticker rule), your buying offer and how many you have in stock, with printing buttons. Sell, Buy and Trade in add the card straight to those screens. Vendor searches now include new sets from TCGdex.
- **Needs attention** (Stock tab):
  - lots not sold for N days (default 90), with a 10% mark-down;
  - lots with a fixed price X% (default 15) away from your sticker rule, with **Use rule**;
  - lots whose sticker no longer matches the asking price, with **Reprint these** (a new sticker source, "Stock whose price changed since its sticker").
  The app now remembers the price each stock sticker was printed at, and when a lot last sold.

## What's new in v3.4

- **More reliable printings (normal / holo / reverse holo / 1st edition).** About a third of TCGdex's English cards have no printing data, so the app now treats a printing as existing if *any* of these sources lists it:
  - TCGdex's own printing list;
  - TCGplayer's live listings (one price per printing), via TCGdex;
  - Cardmarket's reverse-holo price columns, via TCGdex (cards from 2002 on, when reverse holos began);
  - the Pokémon TCG API data captured when the card was added.
  This uses the same request as the price refresh, so it costs nothing extra.
- **See and correct printings.** Each card's ⓘ panel lists the printings that exist and which sources say so. **Not a real printing** hides one (restorable); **Add printing** still adds one. A printing you hold copies of always shows.
- **Existing collections pick up printings at the next price refresh.** Turning on master-set mode re-checks every card.
- **Stamps aren't printings.** Staff, prerelease, league and similar stamped versions are ignored when working out printings; only 1st edition counts.
- **Share links are shorter again** (packed as bytes instead of text, and `index.html` dropped from the address). On a realistic want list they are 25–35% shorter for 10–25 cards and about 15% shorter for large lists. Links from every earlier version still open.

## What's new in v3.3

- **Exports are always grouped by set, oldest set first,** then by card number. This applies to CSV, text, JSON and share links, whatever sort the binder uses. Sets with no release date (custom cards) come last. With "All collections", each collection is listed in turn and ordered this way inside.
- **Include prices** is one switch for every export format, and the choice is remembered. When off: CSV drops the market-price columns and the paid columns, text drops prices and the total, JSON drops price data, and share links carry no prices. A for-sale list from Vendor always includes prices.
- **Share links are about five times shorter.** A 25-card list went from about 1,080 characters to about 260; a 208-card list from about 5,500 to about 990. Links now carry card IDs only; the page that opens the link looks up names and pictures (cards saved on that device first, then the Pokémon TCG API, then TCGdex). If the person opening it is offline and doesn't have the cards saved, they see set codes and numbers only. Custom cards still travel with their names. Older links keep working.
- **Truly short links** (a dozen characters) would need a server to store the list, which this app deliberately doesn't have.

## What's new in v3.2

- **Deals results are saved** per collection and survive closing the app. After each scan, rows that are new or whose flags changed since the previous scan are tagged **New**.
- **Target prices:** set "Your target price" in a card's ⓘ panel. Deals flags the card (★, listed first) when its price is at or below the target, whatever the drop threshold.
- **Japanese prints side by side:** the English and Japanese pictures are shown together with both prices. **Not the same card** hides a pairing, with Undo, and a "hidden Japanese matches" list lets you restore any.
- **Vendor:** a card added from a Japanese, Korean or Chinese search is always treated as that language (tag on stock and stickers), and its price is used as-is. The language % in Vendor settings only applies to English cards you mark as another language.
- **Share links** now carry pictures for new-set and Japanese cards.
- **Offline:** TCGdex card images are saved for offline use, alongside the older image source.
- **Reliability:** TCGdex requests retry twice when the service is busy, and a refresh or scan tells you how many cards couldn't be checked.
- **Storage:** Settings shows saved lookups and offline images. **Clear caches and unused cards** clears lookups, unused cards, saved Deals results and the image cache. Old lookups also expire by themselves (30 days).
- **Phone usability:** all buttons, links and form controls are at least 44px high on touch screens, minimum text size is 12px, and the green ▲ is darker in light mode.
- **Deliberate exception:** captions overlaid on card thumbnails stay at 10–11.5px, because larger text would cover the artwork.

## Prices (GBP)

- **Source (v2.9):** Cardmarket's official price guide (EUR), fetched per card from **TCGdex**, which republishes it every hour. The Pokémon TCG API's prices stopped updating on 1 July 2026, so they're only used for cards TCGdex can't match, and are always flagged stale. TCGplayer (USD) is still selectable in Settings but comes from the same frozen API.
- **Which figure:** Settings → Price figure. Trend (default, Cardmarket's headline figure), 30-day average, 7-day average, or lowest listing. The lowest listing includes Poor copies, so it's often misleadingly low. There is no free condition-filtered figure.
- **Status dots:** 🟢 **good** = your chosen figure, under 3 days old · 🟠 **fallback** = chosen figure missing, so another fresh figure (trend → 30-day → 7-day) is used · 🔴 **stale** = older than 3 days, or only the frozen API price exists. The ⓘ panel lists every figure with its date and source. Reverse holos use Cardmarket's reverse-holo columns.
- **Trend arrows:** ▲/▼ with a percentage when the 7-day average is more than 5% above or below the 30-day average.
- **Links:** "Find on Cardmarket" opens a Cardmarket search for the card name (the old prices.pokemontcg.io links no longer load). Pick the right set and number from the results.
- **Conversion:** GBP is calculated using the ECB reference rate from Frankfurter (`CONFIG.fxUrl`, no key needed). The rate is cached for 12 hours, and you can override it in Settings. If no rate is available, prices show in EUR or USD rather than a guessed rate.
- **Dates:** every price keeps the source's own **price date** (the date that source last updated it) and the date the app **fetched** it. Prices older than 3 days get a red dot.
- **Where prices appear:** a Value column in Checklist (tap the heading to sort high to low), a price panel in ⓘ, the value owned and to-complete under the progress bar, to-complete per set, the text want list and printed checklist, and nine CSV columns (`price_gbp`, `price_native`, `price_currency`, `price_source`, `price_metric`, `price_date`, `fx_gbp_per_unit`, `fx_source`, `price_fetched`).
- **Refresh:** tap ↻ Refresh prices to re-check every card in the collection on TCGdex (6 at a time, so a 200-card collection takes a little while). Cards TCGdex can't match are then tried on the Pokémon TCG API. One card can be refreshed from its ⓘ panel. The vendor screens refresh automatically before pricing (cards checked in the last hour are skipped, 8-second limit, saved prices used if offline).
- **Caveat:** these are free, scheduled syncs, not live listings. Live "cheapest Lightly Played copy right now" isn't available for free: Cardmarket's API isn't open to new applications and scraping breaks their terms. Treat prices as a guide, not a valuation.

## API key

This is optional. Get one free from the Pokémon TCG developer portal and paste it into Settings. It's stored only in this browser and sent only to `api.pokemontcg.io`. Without a key the API still works, but with lower rate limits. The app backs off and retries automatically if it's rate-limited (HTTP 429).

## Updates

The app checks for a new version every time you open it or switch back to it. When one arrives, you'll see **"A new version of PokéBinder is ready → Reload"**. Settings → About this version shows the running version, the offline copy and the address it's running from. **Check for updates** checks for a new version straight away. **Reload app from the internet** clears the offline copy of the app files (not your data) and reloads.

If **Running from** isn't the address you upload to, your Home Screen icon points at an older copy. Back up, open the right address in Safari, and add it to the Home Screen again.

## Upgrading

From v2.3 or earlier, the first time v2.4 opens, each ticked card becomes one copy of "Unspecified" printing, and nothing is lost. Open a card's details to say which printing it is. Older backups restore the same way.

### From v1

When v2 first loads and has no data of its own, it imports the v1 collections, cached cards and owned ticks from the same browser. The v1 data isn't deleted. v1 kept one owned list across all collections, so on import each collection gets the ticks for its own cards.

## Config

Everything you can change is in the `CONFIG` block at the top of `app.js`: API base URL, retry count, page size, default layout and undo timeout.

## Appearance

The app has dark and light themes and follows your device by default. You can choose either in Settings. It respects reduced-motion settings, and touch targets are at least 44 px.

## Licence and attribution

This is a fan-made tool. Card data and images come from the Pokémon TCG API. Pokémon and its trademarks belong to Nintendo, Creatures, GAME FREAK and The Pokémon Company. The app isn't affiliated with or endorsed by them.
