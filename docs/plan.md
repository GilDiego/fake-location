# Plan: Fake Location

The current features are described in the [PRD](PRD.md).

## Implemented

| Change | Pull request |
|---|---|
| First version: country for each site, position, language and time zone | [#1](../../../pull/1) |

Pull request [#2](../../../pull/2) merged `develop` into `main`.

## Planned

No change is planned.

## Known limitations

### Data that the site can still read

- **IP address.** It does not change, so video services, shops and blocks by country that use it still work with the
  real country.
- **Web workers.** A script that runs in a worker reads the real data.
- **Frames of other domains.** A frame from a domain without a rule reads the real data.
- **Text comparison.** `localeCompare` without a language uses the real language of the browser.
- **Detection.** The page can compare several sources or inspect the replaced functions, and find the change.

### Country data

- **One point and one time zone.** They are those of the capital, also in a country with several time zones.
- **One language.** A country with several languages uses only one. Belgium uses Dutch, for example.

### Behavior

- **Rule for a subdomain.** If the site already has a rule, a selection in one of its subdomains changes that rule. To
  have a different country, the subdomain must receive its rule first.
- **Requests to other domains.** The requests that a page of the site makes to other domains also have the new language.
- **Slower dates.** Each operation with a date makes more calculations.
- **Extreme dates.** The dates within one day of the limits of JavaScript, in the years -271821 and 275760, do not work.
- **Change that Chrome rejects.** The extension removes the registered scripts before it registers the new ones. If Chrome
  rejects the registration, the scripts of the pages of all the sites read the real data until a later registration
  succeeds. The previous `Accept-Language` rules stay active, and the popup still lists the previous rules.
- **Incognito windows.** The user must allow the extension in the settings of Chrome.

### Distribution

- **Access to all the sites.** Chrome shows this permission in the installation. The reasons are in
  [ADR 0003](adr/0003-access-to-all-the-sites.md).
- **Installation from the source.** The extension is not in the Chrome Web Store.
- **Verification.** The browser test covers one country and a local page. It does not verify a real site.
