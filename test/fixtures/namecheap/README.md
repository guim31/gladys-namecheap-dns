# Namecheap answers

Answers of `https://dynamicdns.park-your-domain.com/update` (HTTP 200, a small
XML document, even on error; served as `application/json` with an
`encoding="utf-16"` declaration, but UTF-8 in fact).

| File                    | Source                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `password-mismatch.xml` | Captured on the real service on 2026-12-03 (`example.com`, a wrong password).                                                                                             |
| `domain-not-found.xml`  | Captured on the real service on 2026-12-03 (a domain not at Namecheap).                                                                                                   |
| `invalid-ip.xml`        | Captured on the real service on 2026-12-03 (`ip=notanip`).                                                                                                                |
| `success.xml`           | Not captured (no Namecheap domain): the documented success answer, `ErrCount` 0 and the `IP` set, as Home Assistant's `namecheapdns` and ddclient read it.                |
| `host-not-found.xml`    | Not captured: the error reported by users for a host without an A + Dynamic DNS record ("No Records updated. A record not Found;"), in the format of the captured errors. |

Addresses are documentation ones (RFC 5737).
