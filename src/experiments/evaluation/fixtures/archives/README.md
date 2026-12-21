# Vendored benchmark archives

Copies of two small archives whose origin host answers the GitHub Actions runners with `403 Forbidden` (websites.umich.edu, from the runner IP ranges), so CI could not load them. `vendoredUrl` in `benchmark-datasets.ts` points at these files and the loader reads them from disk; `remoteUrl` stays as the origin.

| File | Origin | SHA-256 |
|---|---|---|
| `karate.zip` | https://websites.umich.edu/~mejn/netdata/karate.zip | `e182d7fabbd44f3c75d307c1cf5259f0c4506954d63c37b9f30e629c78c578f6` |
| `lesmis.zip` | https://websites.umich.edu/~mejn/netdata/lesmis.zip | `0f43d2ff1487cc8038dec5a149314d8878fa536e051884b2e06c65dc189e37e2` |

Both were downloaded unmodified on 2026-12-21. They are M. E. J. Newman's network data sets (Zachary's karate club, 1977; Knuth's Les Miserables co-appearances, 1993), from his network data page.
