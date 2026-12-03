# Namecheap Dynamic DNS for Gladys Assistant

A [Gladys Assistant](https://gladysassistant.com) integration that keeps the
hosts of a domain registered at [Namecheap](https://www.namecheap.com) pointed
at the public IPv4 address of your home, through Namecheap Dynamic DNS.
Namecheap only: other dynamic DNS providers have their own integrations.

> **Developed without the hardware: feedback welcome.** Tested against the real
> Namecheap service (refused password, unknown domain, invalid address), but
> without a Namecheap domain nor a real Gladys installation. Please report what
> works and what does not in the
> [issues](https://github.com/guim31/gladys-namecheap-dns/issues).

## Features

- The hosts of one domain (`@`, `www`, `*`, any subdomain, 20 at most) follow
  the public IPv4 address of the home.
- The public address is read every 5 minutes by default (1 minute to 1 hour)
  from three services in turn; a new address needs two of them to agree.
- Namecheap is only called when a host must change, after a new password or
  host, or on demand. What Namecheap accepted is kept under `/data`: a restart
  sends nothing. Failures are retried after 2, 4, 8… minutes (one hour at most);
  a refused password, unknown domain or missing record waits for a change.
- Devices: one per host (last address sent, last result, last update) and a
  "Public address" device.
- An **Update now** action, a scene action and a dashboard widget.
- Scene triggers: public address changed, host updated, update failed (with
  its reason).
- A connection status that says what is missing or what Namecheap refused.
- English, French, German and Spanish.

## Requirements

- Gladys Assistant 5.1.0 or later, with Internet access.
- A domain at Namecheap using the Namecheap DNS, with **Dynamic DNS** turned on
  (Advanced DNS) and an **A + Dynamic DNS Record** per host.

## Installation

In Gladys, open **Integrations → Install from GitHub** and enter
`https://github.com/guim31/gladys-namecheap-dns`. Then fill in the domain, the
Dynamic DNS password and the hosts in the configuration. Step-by-step
instructions: [docs/en.md](docs/en.md) (also in [French](docs/fr.md),
[German](docs/de.md) and [Spanish](docs/es.md)).

## How it works

Each update is one HTTPS request:

```
GET https://dynamicdns.park-your-domain.com/update?host=<host>&domain=<domain>&password=<password>&ip=<ip>
```

Namecheap answers HTTP 200 with a small XML document; `ErrCount` 0 is a success,
otherwise `Err1` says why (`Passwords do not match`, `Domain name not found`,
`No Records updated. A record not Found;`…). The public address comes from
api.ipify.org, ipv4.icanhazip.com and 4.ident.me, asked one after the other
(same logic as [gladys-freedns](https://github.com/guim31/gladys-freedns)).

## Checked for real, and what was not

- Real Namecheap calls with a wrong password, an unknown domain and an invalid
  address: the answers are in `test/fixtures/namecheap` and parsed by the tests.
- The Docker image, run with the constraints of the Gladys sandbox (read-only
  rootfs, all capabilities dropped, 256 MB): the integration and the public
  address detection against the real services, and the integration against the
  fake Gladys of the SDK.
- Not checked: a successful update (no Namecheap domain; tested against a fake
  Namecheap built from the documented answer), and a real Gladys installation.

## Limitations

- One domain per installation; IPv4 only (Namecheap Dynamic DNS has no AAAA
  update).
- Behind a CGNAT, the public address is shared and dynamic DNS cannot reach the
  home.

## Development

```bash
npm ci
npm run format:check
npm run lint
npm test
npx -y github:GladysAssistant/integration-store --skip-image-check .
```

The tests never touch the network: they run against the fake Gladys of the SDK
and a fake Namecheap (`test/helpers/fakeNamecheap.js`).

## Credits

- Built from the official
  [integration template](https://github.com/GladysAssistant/integration-template-js)
  and [SDK](https://github.com/GladysAssistant/integration-sdk-js) of Gladys
  Assistant.
- The behaviour follows the dynamic DNS integrations of the Gladys community
  (William-De71/gladys-no-ip, William-De71/gladys-gandi-livedns,
  LM1LC3N7/gladys-public-ip) and the `namecheapdns` integration of
  [Home Assistant](https://github.com/home-assistant/core) (Apache-2.0).
- Cover: the Namecheap logo from
  [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Namecheap_Logo.svg)
  (public domain, extracted from namecheap.com), a trademark of Namecheap, Inc.,
  used only to name the service.

## Disclaimer

Not affiliated with, endorsed by or sponsored by Namecheap, Inc.

## License

[Apache-2.0](LICENSE)
