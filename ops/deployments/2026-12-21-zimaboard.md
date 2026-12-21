# ZimaBoard: stack-0.1.22 (2026-12-21)

This in-place LAN deployment first used local builds, then the verified GHCR images.
The runtime and Compose project remain `kramerius-test-clean`. Existing LAN
ports, Akubra storage, library settings, accounts and access policies were kept.
Dockhand and Dashy are separate optional tools and were not upgraded.

## Published Images

The [publication workflow](https://github.com/bezverec/gigatiff-kramerius-stack/actions/runs/50752539439)
published all five images. The [verified image lock](../../releases/stack-0.1.22-images.json)
records their exact source revisions and OCI index digests. All five images
were pulled and verified on ZimaBoard. Only web, admin, auth shim and GigaTIFF
were recreated. The bootstrap image was not run against existing data.
The other 14 containers retained their IDs and start times during this switch.

The published server passed the same 350 PNG, 280 RGBA and 84 concurrency
checks as the local build, with no historical mismatches. Six uncached requests
on a loopback-only server also matched the local build byte for byte. All 26
live checks passed again after switching to GHCR, including the real page,
authentication and all 728 indexed PIDs. The runtime now uses the standard
GHCR override with `STACK_VERSION=stack-0.1.22` and `GIGATIFF_SERVER_VERSION=0.3.11`.
The pre-switch environment and override are in the private backup's
`before-ghcr/` subdirectory. Do not mix them with a different image set.

## Initial Local Images

The two new Linux amd64 images were transferred via Docker save/load and
selected locally with `pull_policy: never` in the runtime GHCR override.
These are local Docker IDs, not public registry references:

| Image | Docker ID |
|---|---|
| `localhost/gigatiff-kramerius-web-client:stack-0.1.22` | `sha256:e449f0a4485587407b1e2461e910e577cd714417132477c194708b9a4137044f` |
| `localhost/gigatiff-server:0.3.11` | `sha256:785a621c9485dd36aac6356810d9007bbcba84412c8485dca4bebce9c733c4a0` |

These names refer to the first phase only. At that point admin and auth
still used stack-0.1.21. For a new installation use the published images above.

## Maintenance

The three database dumps were restored to disposable instances first.
The Solr trial loaded all five cores and matched the live sorted PID list.
After verifying that no process was unfinished, application services were
stopped for backup. The private directory
`/home/bezverec/services/backups/kramerius-before-stack-0.1.22-20261221`
contains the previous Compose configuration and environment, three checked
logical dumps, offline tar archives of the three database directories and
Solr data, indexed PIDs and page output. It does not duplicate Akubra or the
image store. Keep private backups off Git.

Both PostgreSQL 18.6 services moved to 18.7; Keycloak PostgreSQL moved from
14.24 to 14.25. No database major changed. The user-index inventory showed no
`bpchar` operator classes, GIN, GiST or invalid indexes. Review the
[18.7](https://www.postgresql.org/docs/18/release-18-7.html) and
[14.25](https://www.postgresql.org/docs/14/release-14-25.html) reindex notes
against each installation's actual indexes. Solr 10.0.0 moved to 10.1.0 with
existing schema and data. Memcached moved to 1.6.47-trixie. Dragonfly 2.2.1
loaded the previous 900 keys. Keycloak skipped its existing realm on start.

The new GigaTIFF image was tested separately on a loopback-only random port
with the read-only library image root. Before switching it in, the previous
disk response cache was moved to the private backup and replaced at the same
path with matching permissions. Dragonfly now uses the separate namespace
`gigatiff-server-response-v14-grok22.1.0-classic`. No global purge was run.
For rollback, use the saved pre-switch override and environment with the
old server image and its own cache. Do not mix cached responses or restore
database snapshots over newer writes without a separate recovery decision.

## Results

- All 16 stack tests and nine image-quality policy tests passed.
- Six JP2 files and an RGB8 TIFF: 350 PNG requests, 280 comparisons, 84 exact
  concurrent responses. All 140 historical Grok/hybrid comparisons matched
  0.3.10 exactly. OpenJPEG comparisons differed by at most one RGB level;
  alpha was identical. This was not a timing benchmark.
- The new binary loads `libgrokj2k.so.4` from Grok 22.1.0. Hybrid `auto` and
  `GRK_MERCURY=0` remain active. All six full-page and region requests on a
  real lossy JP2 matched the old PNG bytes and the final deployed responses.
- All 728 indexed PIDs were preserved. The final 26 checks included all 18
  live containers, restart policies, both registered workers, admin token
  acceptance, login redirect, Terms, OAuth callbacks, branding and real IIIF.
  No host reboot or interactive browser sign-in was performed.
