# 1. Fake what the browser reports, not the IP

Date: 2026-12-26

## Status

Accepted

## Context

A site learns the country from the IP address and from what the browser reports. Changing the IP needs the traffic to leave from a server in that country (Tor or a proxy); an extension alone cannot do it.

## Decision

Fake only position, language and time zone, per site, with scripts that run before the page's own.

## Consequences

Nothing to install or pay, and no traffic leaves through third parties. Sites that decide by IP are not fooled.

Routing through Tor was considered and rejected on 2026-12-26: streaming sites block it.
