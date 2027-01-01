# 4. Complete replacement of the clock

Date: 2026-12-26

## Status

Accepted

## Context

JavaScript has many ways to read the time zone: the methods of `Date`, the text of a date, the formats of `Intl` and the
`Temporal` functions. If one of them still gives the real zone, the page shows incorrect hours or finds the real
country. The browser has no function to change the zone of a page.

## Decision

- `src/lib/clock.ts` replaces the methods of `Date` that use the local time, and calculates them with the offset of the
  selected zone. The offset comes from `Intl`, which contains the data of all the zones.
- The constructors of `Date` and `Intl` are wrapped. They add the zone and the language only if the page does not
  request others.
- A text without a zone is read in the selected zone. The rules for the text follow the behavior of the browser.
- The offsets since 1980 are stored for each quarter of an hour, to reduce the calculations.

The file receives the global object as a parameter, so the tests use it without a browser.

## Consequences

- The dates continue to be real `Date` objects, and an instant does not change.
- The summer time of each zone is correct, because the browser provides it.
- Each operation with a date is slower.
- A new function of JavaScript that reads the zone requires a change in this file.
