# 5. One capital and one language for each country

Date: 2026-12-26

## Status

Accepted

## Context

The user wants to select a country and not to configure a position, a language and a time zone. The three values must
agree: a site can compare them. Some countries have several time zones or languages.

## Decision

`src/lib/countries.ts` contains a table with one line for each country: the point and the time zone of the capital, and
one language. The table is part of the extension.

The names of the countries come from the browser, in its language and in English.

## Consequences

- One selection changes the three values.
- The extension needs no network access.
- The user cannot select another city, zone or language of a country.
- A change in the data of a country requires a new version. The changes in the rules of a time zone come with Chrome.
