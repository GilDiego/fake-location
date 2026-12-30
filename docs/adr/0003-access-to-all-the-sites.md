# 3. Access to all the sites

Date: 2026-12-26

## Status

Accepted

## Context

The user can select any site. The extension needs access to a site to register a script in it and to change its header,
and the access must be ready before the page loads. The access after a click on the icon ends when the user goes to
another site.

## Decision

The extension requests access to all the sites (`<all_urls>`) in the installation. It acts only on the sites with a
rule.

The other permissions are `storage`, `scripting` and `declarativeNetRequestWithHostAccess`. The extension has no server,
and its rules stay in the local storage.

## Consequences

- The user selects a country with one operation, without a permission for each site.
- The change works in each visit, also after a restart of Chrome.
- Chrome shows a wide permission in the installation. The README explains the reason.
