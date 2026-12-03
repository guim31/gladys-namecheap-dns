# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.0.0] - 2026-12-03

### Added

- Namecheap Dynamic DNS: the hosts of a domain (`@`, `www`, `*`, subdomains)
  follow the public IPv4 address of the home. The address is read every 5
  minutes by default (two of three services must agree), and Namecheap is only
  called when a host must change.
- One device per host (last address sent, last result, last update) and a
  "Public address" device.
- An "Update now" action, a scene action and a dashboard widget with the
  public address, the state of each host and an Update now button.
- Scene triggers: public address changed, host updated, update failed (with
  the reason: password refused, domain not found, missing record…).
- The connection status says what is missing or what Namecheap refused.
- Texts and documentation in English, French, German and Spanish.

[Unreleased]: https://github.com/guim31/gladys-namecheap-dns/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/guim31/gladys-namecheap-dns/releases/tag/v1.0.0
