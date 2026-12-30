# 2. Registered script for each site

Date: 2026-12-26

## Status

Accepted

## Context

A page can read the language or the time zone in its first line of code. The replacement must be ready before that
moment. It must also be in the same environment as the scripts of the page, because Chrome isolates the normal scripts
of an extension.

A script that Chrome starts by itself cannot receive a parameter, so it does not know which country to use.

## Decision

- For each rule, the background script registers a script in Chrome with the pattern of the site. Chrome runs it at the
  start of the document, in the environment of the page and in all its frames.
- The build creates one file for each country, which only stores its code in a variable. Chrome runs that file first.
  The page script then reads the variable and removes it.
- If a subdomain has its own rule, the script of the parent excludes it.
- A network rule of Chrome changes the `Accept-Language` header, because a script cannot change the first request.
- The background script makes one change at a time and registers the rules again after an update.

## Consequences

- When registration succeeds, the replacement runs in matching page frames. If Chrome rejects registration after the existing scripts are removed, page scripts see the real values until registration succeeds again.
- The extension needs no script in the sites without a rule.
- Chrome applies the rules without the background script, which can be inactive.
- The replacement does not reach the web workers.
- The package contains about 200 small files.
