# Fake Location

Chrome extension that makes a site believe you are in another country. You choose the country per site. English and Spanish.

1. Open a site and click the pin.
2. Type or pick a country. The page reloads.
3. To stop, choose **My real location**, or the ✕ next to a site in the list.

## What it fakes

- Position (GPS).
- Language, including the `Accept-Language` header.
- Time zone: dates, clocks and formats.

A rule covers the whole site, subdomains included: one for `example.com` also covers `mail.example.com`, unless that one got its own rule first.

## Limits

- **Your IP does not change.** Sites that decide by IP still see your real country: streaming, most country blocks and many shops. For those you need a VPN or a proxy.
- What a chosen site loads from other domains is asked for in the new language too.
- Web workers, and frames from other domains, still see your real data.
- A site that looks for it can tell that the data is faked.
- The position and the time zone are those of the capital, also in countries with several zones.
- Dates are slower on the chosen sites, and those within a day of the limits of JavaScript (the years -271821 and 275760) do not work.
- In incognito it only works if you allow it there, in the extension's details.

## Privacy

Your choices stay in this Chrome profile. There is no server and no analytics, and the extension makes no network requests of its own. It asks for access to every site because any of them can be chosen; it only acts on the ones you choose.

## Install from source

Needs Node.js.

1. `npm install` and `npm run build`.
2. In `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose `.output/chrome-mv3`.

`npm run check` runs every test.

## Credits

Flags: [country-flag-icons](https://gitlab.com/catamphetamine/country-flag-icons), MIT.

## Documentation

- [docs/PRD.md](docs/PRD.md): features, supported platforms and scope.
- [docs/plan.md](docs/plan.md): implemented changes and known limitations.
- [docs/adr/](docs/adr/README.md): architecture decision records.
