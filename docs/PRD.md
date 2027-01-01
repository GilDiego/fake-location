# PRD: Fake Location

## Overview

Fake Location is a Chrome extension that changes the country that a site reads from the browser. The user selects a
country for each site. The extension then replaces the position, the language and the time zone in the pages of that
site.

The extension does not change the IP address. A site that uses the IP address still knows the real country.

The extension has three parts:

| Part | Location | Function |
|---|---|---|
| Popup | `src/entrypoints/popup/` | Shows the country of the current site and lets the user change it |
| Background script | `src/entrypoints/background.ts` | Stores the rules and registers them in Chrome |
| Page script | `src/entrypoints/spoof.ts` | Replaces the data of the browser inside the page |

The design decisions are in the [architecture decision records](adr/README.md). Known limitations are in the
[plan](plan.md).

## Users and supported platforms

The product has one user, who opens sites in Chrome. It has no accounts.

| Item | Requirement |
|---|---|
| Browser | Chrome on a computer |
| Installation | From the source, with Node.js and the developer mode of Chrome |
| Language of the interface | English or Spanish, according to Chrome |
| Connection | Not required by the extension |

## Terms

| Term | Definition |
|---|---|
| Site | The name of a host without `www.`, such as `example.com`. It includes its subdomains |
| Rule | A site and the country that the user selected for it |
| Country data | The position and the time zone of the capital, and one language |

## User stories

### US-001 · Country of a site

As the user, I want to select a country for the current site, so that the site shows what it shows there.

Acceptance criteria:

- The popup shows the site and whether its data is real.
- The user types a name or a code, or selects a country from the list. The search accepts English and the language of
  Chrome, with or without accents.
- After the selection, the page reloads with the new data.
- If Chrome rejects a registration, the previous scripts stay active and the popup shows an error.
  The extension updates existing scripts in place and removes obsolete ones last.

Implementation: `src/entrypoints/popup/main.ts`, `src/entrypoints/popup/combobox.ts`, `src/lib/search.ts` and
`src/lib/apply.ts`.

### US-002 · Rules by site

As the user, I want each site to have its own country, so that the other sites keep my real data.

Acceptance criteria:

- A rule covers the site and its subdomains.
- If a subdomain has its own rule, that rule applies to it and to its subdomains.
- The rules stay after a restart of Chrome and an update of the extension.
- The popup does not accept an internal page of Chrome.

Implementation: `src/lib/rules.ts` and `src/entrypoints/background.ts`.

### US-003 · Position

As the user, I want the site to read a position in the selected country, so that its maps and searches use it.

Acceptance criteria:

- On HTTPS pages and other secure contexts, the page reads the position of the capital with an accuracy of 50 meters.
- The page reads that it has permission for the position. Chrome does not ask the user, because no real position is
  read.

Implementation: `src/lib/place.ts`.

### US-004 · Language

As the user, I want the site to read the language of the selected country, so that its content agrees with the position.

Acceptance criteria:

- The page reads the language of the country, then the general language and then English.
- The `Accept-Language` header of the requests has the same languages.
- The formats of dates, numbers and lists use that language, unless the page requests another one.

Implementation: `src/lib/place.ts`, `src/lib/clock.ts` and `headerRulesFor` in `src/lib/rules.ts`.

### US-005 · Time zone

As the user, I want the clock of the site to use the time zone of the selected country, so that its hours are the local
ones.

Acceptance criteria:

- The dates, the formats and the `Temporal` functions use the time zone of the capital, with its summer time.
- If the page requests a time zone, that one is used.
- A date without a time zone is read in the time zone of the country.

Implementation: `src/lib/clock.ts`.

### US-006 · Return to the real data

As the user, I want to stop the change in any site, so that the site reads my real data again.

Acceptance criteria:

- **My real location** removes the rule of the current site, and the page reloads.
- The popup lists the other sites with a rule. A button next to each one removes its rule.

Implementation: `src/entrypoints/popup/main.ts`.

### US-007 · Privacy

As the user, I want my selection to stay in my browser, so that no other person knows which sites I change.

Acceptance criteria:

- The rules are in the local storage of the Chrome profile.
- The extension makes no network requests of its own and has no analytics.

Implementation: `src/entrypoints/background.ts`.

## Out of scope

- **IP address.** The reasons are in [ADR 0001](adr/0001-fake-browser-data-not-the-ip.md).
- **Exact position.** The user selects a country and not a city or a point.
- **Protection against detection.** A site that looks for the change can find it.
- **Synchronization between computers.** The rules belong to one Chrome profile.
