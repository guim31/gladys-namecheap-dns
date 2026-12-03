# Namecheap Dynamic DNS

Keep the hosts of a domain registered at [Namecheap](https://www.namecheap.com)
pointed at the public IPv4 address of your home: `example.com`, `www`, `*`, `nas`…
Gladys reads the public address regularly and tells Namecheap as soon as it
changes. This integration is **for Namecheap only**: for another dynamic DNS
provider, look for its own integration in the store.

> **Developed without the hardware: feedback welcome.** This integration was
> tested against the real Namecheap service (refused password, unknown domain)
> but without a Namecheap domain nor a real Gladys installation: the successful
> update was tested against a simulated service built from Namecheap's
> documented answer. If something does not work as described, please say so on
> the [Gladys forum](https://community.gladysassistant.com) or in the
> [issues](https://github.com/guim31/gladys-namecheap-dns/issues).

## What you need

- Gladys Assistant 5.1.0 or later, with Internet access.
- A domain at Namecheap that uses the Namecheap DNS (BasicDNS, PremiumDNS or
  FreeDNS of Namecheap).
- **Dynamic DNS turned on** for the domain, and for each host an **A + Dynamic
  DNS Record**. IPv4 only: Namecheap Dynamic DNS does not update AAAA records.

## Set up

1. In the Namecheap dashboard, open **Domain List**, then **Manage** next to the
   domain, then the **Advanced DNS** tab.
2. Under **Dynamic DNS**, turn the switch on and copy the **Dynamic DNS
   Password** shown. It is not the password of your Namecheap account.
3. Under **Host Records**, add an **A + Dynamic DNS Record** for each host: `@`
   for the domain itself, `www`, `*` for every subdomain, or a name of your
   choice. The value can be anything (`127.0.0.1`): Gladys replaces it.
4. In Gladys, open **Integrations**, then this integration, then
   **Configuration**, and fill in:
   - **Domain**: the domain, like `example.com` (without `www`).
   - **Dynamic DNS password**: the password copied at step 2.
   - **Hosts**: the hosts created at step 3, separated by commas, like
     `@, www`. `@` by default. A host written in full (`www.example.com`) is
     accepted.
   - **Check of the public address**: how often the public address is read, 5
     minutes by default. Namecheap itself is only called when a host must
     change.
   - **Language of the integration texts**: the language of the feature names
     and of the results.
5. Save. The connection status says what is missing or what Namecheap refused.
6. In the **Discover** tab, add the devices you want to follow.

## Devices

- **One device per host** ("www.example.com (Namecheap)"), with three texts:
  - **Last address sent**: the last address Namecheap accepted.
  - **Last result**: `Up to date`, `Waiting`, or the last error (password
    refused, domain not found, no such Dynamic DNS record, Namecheap
    unreachable…).
  - **Last update**: when Namecheap last accepted an update.
- **Public address (Namecheap)**: the **Public IPv4** of the home.

The update is sent only when the public address differs from the one Namecheap
last accepted, when a host or the password changes, or on demand. What
Namecheap accepted is kept, so a restart of Gladys sends nothing. A failed
update is retried after 2, 4, 8… minutes (one hour at most); a refused
password, an unknown domain or a missing record waits for a new address or a
new configuration.

## Dashboard

The **Namecheap Dynamic DNS** widget shows the public address, one row per
host (its address when up to date, the error otherwise), the time of the last
check and an **Update now** button. Its settings hide the public address
(**Show the public address**) and the button (**Show the Update button**).

## Scenes

### Triggers

- **Namecheap: public address changed**: the public IPv4 address of the home
  changed. Variables: **New address**, **Previous address**.
- **Namecheap: host updated**: Namecheap pointed a host at a new address.
  Filter: **Host**. Variables: **Host**, **New address**.
- **Namecheap: update failed**: a host could not be updated, once per error and
  not at every retry. Filters: **Host**, **Reason**. Variables: **Host**,
  **Reason**, **Namecheap answer**.

### Actions

- **Namecheap: update now**: sends every host to Namecheap, even unchanged.
  Fails when a host could not be updated. Outputs: **Hosts up to date**, **Hosts in
  error**, **Public IPv4**.

The **Update now** action of the Configuration screen does the same, at most
once a minute.

### Scene ideas

- Receive a message when the public address of the home changes.
- Receive a message when an update fails with the reason **Password
  refused**.

## Troubleshooting

- **"Namecheap refuses the password"**: copy the Dynamic DNS password of the
  domain again (Advanced DNS). Turning Dynamic DNS off and on again gives a new
  password.
- **"Namecheap does not find the domain"**: check the spelling, and that the
  domain uses the Namecheap DNS.
- **"A host has no A + Dynamic DNS record"**: create the record in Advanced
  DNS. An ordinary A record is not enough.
- Once the problem is fixed at Namecheap, save the configuration again or use
  **Update now**: a refused host is not retried before.
- **"The public address cannot be read"**: Gladys has no Internet access, or
  the three address services (ipify, icanhazip, ident.me) are unreachable.
- For details, start the integration with the `LOG_LEVEL=debug` environment
  variable. The password never appears in the logs.

## Limits

- Namecheap only, one domain per installation, 9 hosts at most.
- IPv4 only: Namecheap Dynamic DNS has no AAAA update.
- The public address is read from three Internet services; two must agree
  before a host is moved, so one wrong answer never changes your DNS.
- Behind a CGNAT (some 4G and fibre boxes), the public address is shared and
  dynamic DNS cannot reach your home.
- Not affiliated with Namecheap, Inc.
