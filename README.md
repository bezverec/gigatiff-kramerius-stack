# GigaTIFF Kramerius Stack

This repository contains a reproducible local or LAN test deployment for the
GigaTIFF Kramerius Stack: the Kramerius API connected to the GigaTIFF IIIF image
server.

It tracks configuration and installation scaffolding only. Runtime databases,
Akubra object-store data, Solr indexes, imported NDK packages, generated JP2
files, logs, caches and temporary files are intentionally ignored.

## Versioning

Stack version means a tested integration bundle. Component versions keep their
own upstream meaning.

### Current Release (2026-12-21)

`versions.toml` describes **stack-0.1.22**, published on GHCR and deployed
on ZimaBoard. The [publication workflow](https://github.com/bezverec/gigatiff-kramerius-stack/actions/runs/50752539439)
built five public Linux amd64 images. Their [OCI index digests](releases/stack-0.1.22-images.json),
source revisions, SPDX SBOM and SLSA provenance were verified anonymously.
The source tag stays at `643c87c3ac420b2681af04136edb53c845b37c9d`.
Use the post-publication defaults on main or, when using the source tag, set
`STACK_VERSION=stack-0.1.22`, `GIGATIFF_SERVER_VERSION=0.3.11` and
`GIGATIFF_CACHE_NAMESPACE=gigatiff-server-response-v14-grok22.1.0-classic`
explicitly. Isolate old disk responses as well when changing codec versions.

| Component | Deployed version |
|---|---|
| Kramerius API, curator and public workers | 7.2.5 |
| Web / admin client | 3.0.43 / 1.6.5 |
| Process Manager / Akubra | 1.5.3 / 1.8 |
| GigaTIFF / Grok | 0.3.11 / 22.1.0, hybrid auto, GRK_MERCURY=0 |
| Solr | 10.1.0 |
| Kramerius and process PostgreSQL | 18.7 |
| Keycloak / its PostgreSQL | 22.0.11-1.10 / 14.25 |
| Dragonfly / Memcached | 2.2.1 / 1.6.47-trixie |

The [web client](https://github.com/ceskaexpedice/kramerius-web-client-v3/releases/tag/v3.0.43)
adds optional homepage section anchors and changes the upstream registry URL.
No replacement of the local library configuration is required. Rebuild both
Grok and GigaTIFF for the new native ABI; do not swap a shared library in place.
See the [deployment notes](ops/deployments/2026-12-21-zimaboard.md) for image
identities, backup scope and checks. The legacy Keycloak database still needs
a separate major-version migration.

### Previous Release (2026-12-09)

The release tag's `versions.toml` describes the published `stack-0.1.21` bundle:

| Component | Current | Previous Published Bundle |
|---|---|---|
| Kramerius API and curator/public workers | 7.2.5 | 7.2.3 |
| Web client v3 | 3.0.42 | 3.0.40 |
| Admin client | 1.6.5 (`e08ec60de2a29dabe6549d132a0b8f0a25ec090f`) | 1.6.3 |
| GigaTIFF server | 0.3.10 / Grok 21.2.0 | 0.3.9 / Grok 21.0.0 |

All five public Linux `amd64` images were published by
[GitHub Actions](https://github.com/bezverec/gigatiff-kramerius-stack/actions/runs/48296591414)
and verified for anonymous access, exact source revision labels, SPDX SBOM and
SLSA provenance. The [immutable image lock](releases/stack-0.1.21-images.json)
records their OCI index digests. The GHCR override, `.env.example` and endpoint
helpers at that time selected `stack-0.1.21` / server `0.3.10`.
The release tag remains at stack source `b973131ab003bd7a0db1fe6fddf372ec17a77f74`;
the server image source is `c2cce6b29d4ef9263579c50a8fdba20e94892d5e`.
Later documentation/default-promotion commits do not move that tag.

ZimaBoard was upgraded in place after backups and the published-artifact repeat.
All 728 indexed PIDs were preserved; databases, Solr, Keycloak and optional tools
were not restarted. See the [deployment record](ops/deployments/2026-12-09-zimaboard.md)
for the additive schema migration, cache isolation, verification and backup scope.

Database versions, Keycloak, optional tools and build/runtime
base pins are unchanged. This is not a claim that those components are current
or a supported production security baseline; the Keycloak/PostgreSQL 14 migration
remains a separate backed-up operation.

The [7.2.5 core](https://github.com/ceskaexpedice/kramerius/releases/tag/v7.2.5)
adds asynchronous/versioned access logs and schema verification. The local
bootstrap checks the required fields before waiting for the API, since the
new core refuses to start if a required schema field is missing. The local
`logs` schema adds eight upstream fields: `hrh_kramerius_client_url`,
`hrh_kramerius_client_app`, `hrh_kramerius_client_version`,
`hrh_kramerius_intent`, `log_format`, `stream_name`, `stream_mime`, and
`image_kind`. `hrh_kramerius_intent` is multivalued; `log_format` is an integer.
All three `logs`, `search` and `processing` field-name sets were checked against
the tagged upstream common schemas, retaining our existing local fixes.

For an existing runtime, back up its configuration and merge only these missing
field definitions from `mnt/containers/solr/data/logs/conf/managed-schema` into
its active logs schema, then reload the **logs** core. Do not overwrite an active
managed schema or replace its indexes with an empty template. Historical log
records will not acquire the new fields automatically; no search-index rebuild
is required by this additive logging change. Keep the existing `text_ocr`
search default and custom search/processing fields.

If the Schema API reports `Unable to persist managed schema`, inspect the bind
mount's ownership first. On the existing ZimaBoard runtime the deployment user
owns the schema, not the Solr container UID. The backed-up file was therefore
updated additively by its owner and the core reloaded; no recursive ownership
change or replacement with the clean-install schema was necessary. Check all
eight live field definitions after reload, not merely the HTTP reload status.

```bash
curl -fsS "http://127.0.0.1:${SOLR_PORT:-8983}/solr/admin/cores?action=RELOAD&core=logs&wt=json"
```

The [3.0.42 web client](https://github.com/ceskaexpedice/kramerius-web-client-v3/releases/tag/v3.0.42)
adds optional `coverAndContentRule`. It stays absent here: a UI preview rule must
match a verified backend access policy and must not imply permission to images
that the backend still denies. Local worker export targets, the six-request tile
limit, Terms/login/logout routing, G branding and square controls are retained.
CDK source failover settings remain irrelevant to this single-library deployment.

The [1.6.5 admin client](https://github.com/ceskaexpedice/kramerius-admin-client/releases/tag/v1.6.5)
also includes the preceding release's Keycloak user-management UI. Existing login,
collection and process administration do not provision its separate confidential
service account. To enable those new Keycloak admin operations, configure
`keycloak.admin.url`, `keycloak.admin.realm`, `keycloak.admin.clientId` and
`keycloak.admin.secret` for a dedicated least-privilege service client. Use the
container-reachable Keycloak URL/port, not browser loopback. Do not reuse the public
browser client or commit a real secret into this repository.

[Grok 21.2.0](https://github.com/GrokImageCompression/grok/releases/tag/v21.2.0)
uses `libgrokj2k.so.3`; rebuild native libraries and generated Rust bindings together.
The hybrid decoder policy and `GRK_MERCURY=0` remain unchanged. The local z2000
experiment is excluded from the build. All five custom Linux `amd64` images
were first built locally without Actions or registry uploads. The verified
source is committed separately for clean publication with immutable revisions.
Native runtime checks confirm server `0.3.10`, Grok `21.2.0` and the new ABI.
The feature-enabled Linux workspace passed 67 tests and the stack passed 16 tests.
An isolated empty Compose project also passed bootstrap, 34 HTTP/config/auth
checks (including the eight active Solr log fields), and a five-step collection
test: create/read in Akubra 1.8, indexing through Process Manager 1.5.3 and curator
7.2.5, standalone visibility in client search, and deletion with index cleanup.
Browser inspection confirmed one native header login, no duplicate fallback,
the unchecked Terms checkbox and disabled consent-gated button, square login
controls, the G favicon, and `/auth/logged-out` returning to the homepage without
console warnings/errors. No Terms were accepted and no interactive browser
sign-in was performed; backend admin-token acceptance and OAuth redirects/errors
were tested separately. The temporary stack was removed afterwards without
deleting its database volumes or changing any other deployment.
The initial classic matrix completed 350 PNG requests and 84 matching concurrent
outputs, but failed 50 of 280 comparisons under the strict historical
pixel-exact policy. Differences are limited to one RGB level in three user-copy
fixtures; all OpenJPEG-reference checks pass their one-level tolerance, with
no alpha differences. On 2026-12-09 the owner accepted a one-level RGB tolerance
for reviewed lossy JP2 only. The new SHA-256-bound source-profile policy passes
all 280 comparisons, while reversible JP2, TIFF, alpha and concurrent repeatability
remain exact. Nine unit tests exercise the policy, including rejection of mixed
profiles, hash drift, incomplete matrices and two-level deltas. Original diagnostic
failures remain recorded; Mercury is not accepted or enabled.
The actual published `0.3.10` artifact then passed the full repeat: 350 PNG
responses, 280 policy-qualified RGBA comparisons and 84 exact concurrent outputs.
Layer and configuration SHA-256 values were checked before importing that image
for testing. This quality-only repeat does not replace the earlier local timings.
See the [verification report](https://github.com/bezverec/gigatiff/blob/main/docs/benchmarks/2026-12-09-grok.md).

For codec comparisons, disable response caching or use both a separate cache
directory and a new Dragonfly namespace. Codec versions and `GRK_MERCURY` are
not part of current disk-cache keys; changing only the shared-cache namespace
does not invalidate existing disk files. Do not purge a live shared cache merely
to run this local comparison.

### Published Bundle

Current published release:

```text
GigaTIFF Kramerius Stack: stack-0.1.22
Runtime directory:          gigatiff-kramerius
```

Compatibility matrix:

```text
Core:
  Kramerius API:            7.2.5
  Kramerius web client v3:  3.0.43
  Kramerius admin client:   1.6.5 (e08ec60de2a29dabe6549d132a0b8f0a25ec090f)
  GigaTIFF server:          0.3.11 (Grok 22.1.0)
  Akubra (bundled):         1.8
  Web-client auth shim:     0.1

Services:
  Curator worker:           7.2.5
  Public worker:            7.2.5
  Process manager:          1.5.3
  Solr:                     10.1.0
  Kramerius PostgreSQL:     18.7
  Process PostgreSQL:       18.7
  Keycloak PostgreSQL:      14.25
  Keycloak:                 22.0.11-1.10
  Dragonfly:                2.2.1
  Memcached:                1.6.47 (Debian Trixie)
  Hazelcast locks server:   2.0

Optional tools:
  Dockhand:                 1.0.54
  Dashy:                    4.8.0

Build/runtime bases:
  Rust:                     1.99.1 / Debian Trixie
  Python auth shim:         3.15.1 / Alpine 3.24
  Node admin build:         24.22.1 / Debian Trixie
  Apache admin runtime:     2.4.69 / Debian Trixie
  Debian snapshot:          trixie-20261020-slim
```

The immutable published image lock is `releases/stack-0.1.22-images.json`.
The release tag's `versions.toml` describes the same tested bundle.

### Previous Release (2026-11-27)

`stack-0.1.20` updates the API and both workers to `7.2.3`, the web client
to `3.0.40`, the admin client to `1.6.3`, Process Manager to `1.5.3`, and the
GigaTIFF server to `0.3.9` with Grok `21.0.0`. Database majors, Keycloak,
optional tools and runtime/build base versions are unchanged.

The upstream core now depends on Akubra `1.8` and process API `1.5.3`; use the
matching workers and manager together. Keep existing Akubra stores and their
configuration: this update does not move or rebuild object-store data.
The single-library Solr `search` configuration now uses `text_ocr` as its
default query field, following upstream issue #1373. The indexed field
already exists, so this config-only change needs a core reload, not a reindex.
For an existing runtime, merge the updated `search/solrconfig.xml` into the
active config location, preserve local schema fixes and data, then reload:

```bash
curl -fsS "http://127.0.0.1:${SOLR_PORT:-8983}/solr/admin/cores?action=RELOAD&core=search&wt=json"
```

CDK collection schema changes are not installed into the single-library
`search` core. The admin client's new CDK features are not enabled here.
Web-client `export.publicWorkerLibraries` explicitly includes `gigatiff`,
retaining worker-based EPUB/TXT/PDF exports for this instance; change that
list too if changing `app.code`. `viewer.imageLoaderLimit=6` bounds concurrent
IIIF tile requests. Upstream session-expiry and logout changes retain the
same-origin auth shim and Terms consent flow. Nginx serves both
`/auth/callback` and the new `/auth/logged-out` route through the SPA rather
than forwarding the latter to the auth shim.
Grok 21 changes its library ABI to `libgrokj2k.so.2`; the server and generated
FFI bindings must be rebuilt together. Copying the new library into an old
server image is not supported. The hybrid policy and explicit
`GRK_MERCURY=0` default are retained after benchmark/quality verification.
Classic Grok and hybrid outputs passed 280 RGBA comparisons exactly against
the previous server. Mercury's two rare single-pixel RGB deltas of two exceed
the conservative historical-output gate, so it remains an explicit opt-in.
See the [Grok 21 report](https://github.com/bezverec/gigatiff/blob/main/docs/benchmarks/2026-11-27-grok.md)
for timing, memory, scope and the separate diagnostic results.
The release passed 67 feature-enabled Linux workspace tests, 14 stack/helper
tests, 26 HTTP/config/authentication checks and a five-step collection test:
create/read in Akubra, worker-driven indexing, standalone collection visibility
through the client search API, and deletion with index cleanup. Browser checks
confirmed the native header login, no duplicate shortcut, the unchecked Terms
checkbox and disabled consent-gated button, square controls, the G favicon,
and successful routing from `/auth/logged-out` back to the homepage. No Terms
were accepted and no interactive browser sign-in was performed; backend token
acceptance and OAuth redirects/errors were tested separately.
For a Mercury comparison, use an isolated server with response caching disabled
or a separate cache directory and shared-cache namespace. The engine environment
flag is not itself part of response-cache keys; a cache hit does not measure
the new decoder.
The admin image installs its pinned lockfile with `npm ci --no-audit --no-fund`.
Automatic advisory lookups caused excessive registry requests and memory use
during image construction. This does not change dependency versions or disable
required install scripts; a dependency security audit remains a separate check
and is not implied by a successful image build.

`stack-0.1.20` and GigaTIFF `0.3.9` were published through
[GitHub Actions](https://github.com/bezverec/gigatiff-kramerius-stack/actions/runs/46011012078)
on 2026-11-27. All five public images were verified for anonymous manifest/config
access, exact source revision labels, SPDX SBOM and SLSA provenance. Immutable
index digests are recorded in
[`releases/stack-0.1.20-images.json`](releases/stack-0.1.20-images.json).
The platform is Linux `amd64`, not a multi-architecture release. Publication
did not deploy or restart the ZimaBoard installation.

The actual published server was fetched anonymously by its verified OCI index,
with compressed-layer and uncompressed-layer SHA-256 checks, then imported
into Docker and tested again. All 350 PNG responses, 280 RGBA comparisons and
84 concurrent requests passed, including TIFF RGB/alpha ground truth and
forced-backend header checks. Classic/hybrid old/new outputs were pixel-exact;
Grok/OpenJPEG comparisons stayed within one RGB level with no alpha differences.
No timing measurements from this post-publication repeat replace the earlier
local benchmark results.

The previous `stack-0.1.19` and GigaTIFF `0.3.8` were published through
[GitHub Actions](https://github.com/bezverec/gigatiff-kramerius-stack/actions/runs/42997301927)
on 2026-11-11. All five images were verified for anonymous registry access,
exact source revision labels, SPDX SBOM and SLSA provenance. Immutable index
digests are recorded in
[`releases/stack-0.1.19-images.json`](releases/stack-0.1.19-images.json).
The platform is Linux `amd64`, not a multi-architecture release. Publication
did not deploy or restart the ZimaBoard installation.

The older GHCR bundle `stack-0.1.18` with GigaTIFF `0.3.7` was built directly
on the local workstation without GitHub Actions on 2026-10-22. All five images
were pulled successfully and verified for anonymous access, source revision
labels, SBOM and provenance. The platform is Linux `amd64`; this is not a
multi-architecture release. The lock pins the exact GigaTIFF image source.
Publishing did not deploy or restart the ZimaBoard installation.

`stack-0.1.19` updates the API and both workers to `7.2.2.5`, the web client
to `3.0.37`, and the GigaTIFF server to `0.3.8` with Grok `20.4.25`.
Database majors, Solr, authentication, optional tools and base-image versions
are unchanged. The upstream `7.2.2.5` schema change only adds `processId` to
the CDK `reharvest` core, which this single-library stack does not run; the
local `search` and `kapp-sync` schema fixes remain intact. No local-index
schema replacement or reindex is required by this update alone. CDK cache
database settings are optional and are not enabled here. The client keeps
the existing local configuration, terms/login bridge, branding and square
corners; the upstream changes add no mandatory local-config fields.

The GHCR workflow now passes the codec, Rust and Debian versions from
`versions.toml` as build arguments rather than relying on Dockerfile defaults.
The stack repository is public and uses standard Ubuntu runners: their
compute does not consume the private-repository Actions allowance. Artifact
and cache storage have separate limits. When Actions is unavailable, the
documented local build/publish script remains supported.

Local verification passed 67 feature-enabled GigaTIFF Linux workspace tests,
10 stack/login/version-lock tests, 280 RGBA comparisons and 20 HTTP/config/auth
smoke checks against a fresh empty Compose project. The browser check retained
the Terms checkbox, disabled login until consent, a single native header login
and square corners. The existing libtiff multi-row LZW-strip sampling issue
was reproduced in both old and new server images and remains a documented
limitation, not a new Grok regression. See the GigaTIFF
[verification report](https://github.com/bezverec/gigatiff/blob/main/docs/benchmarks/2026-11-11-grok.md).
The server image pulled from GHCR was then tested again: all 350 PNG responses,
280 full-image RGBA comparisons and 84 concurrent requests passed, including
TIFF color/alpha checks. Tested old/new backend outputs were pixel-exact;
Grok versus OpenJPEG differed by at most one RGB level, with no alpha differences.
These are fixture-based checks, not a claim of exhaustive format coverage.

When upgrading an existing runtime, preserve its endpoint/credential settings
and explicitly set `STACK_VERSION=stack-0.1.22` and
`GIGATIFF_SERVER_VERSION=0.3.11` in its `.env` before pulling the GHCR override
after reviewing the release notes and backing up the runtime.
The new `.env.example` does not overwrite an existing runtime `.env`.
Do not delete database volumes, Akubra data, imported documents or indexes.

```powershell
node --test scripts/tests/*.test.cjs
```

`stack-0.1.5` refreshes the GigaTIFF server image to `0.3.1`. That image builds
Grok from upstream commit `06c96bfbc38c74d386ce27018002d3febfff8f0c`, which
fixes the lossy RPCL JP2 region/reduce artefact reproduced during local testing.
The recommended JP2 runtime mode remains the hybrid `auto` mode: OpenJPEG is the
primary decoder and Grok is available as fallback or an explicitly selected
backend.

`stack-0.1.6` upgrades the Kramerius API, curator worker and public worker to
`7.2.1.1`. Upstream release notes mention a new field in the `search` Solr index
for map/georeference search; the schema tracked in this repository was compared
against the `v7.2.1.1` Solr 9 schema and already contains the required fields.
Existing data with maps or georeferences should still be reindexed after the
upgrade so the new index content is populated.

`stack-0.1.7` upgrades the Kramerius web client v3 to `3.0.16-beta`. The
upstream release refreshes audio-recording pages, favorites-list behavior,
accessibility modes, collection display, metadata grouping, and several document
detail edge cases.

`stack-0.1.8` upgrades the Kramerius web client v3 to `3.0.18-beta`. This
upstream release changes the runtime configuration layout: client configuration
files are now served directly from `/local-config/` instead of
`/local-config/<krameriusId>/`. The stack follows that layout, so the GigaTIFF
client configuration is tracked as `public/local-config/config-main.json`,
`public/local-config/config-licenses.json` and
`public/local-config/config-homepage.json`.

`stack-0.1.9` upgrades the Kramerius web client v3 to `3.0.19-beta`. The
upstream release adds optional loading of UI configuration from the Kramerius API
`/ui-config/` endpoints. This stack keeps local `public/local-config/*` files as
the default source of truth and writes `apiConfigBaseUrl: ""` plus
`forceApiConfig: false` into `assets/env.json`; API-loaded configuration can be
enabled later with `APP_API_CONFIG_BASE_URL` and `APP_FORCE_API_CONFIG=true`.
The local `config-main.json` was also aligned with the new upstream config shape
by adding explicit integrations/export settings, `features.showExportHistory`,
the broader document-type list, and `search.facetThreads`.

`stack-0.1.10` upgrades the Kramerius web client v3 to `3.0.20-beta`. The
upstream release focuses on fixes for favorites-list searches, collection data
loading, multivolume-publication search pagination and counts, periodical
filters, year-range validation, mobile reader controls, FAQ display and updated
localization. The runtime configuration shape was checked against the
`trinera/cdk-client:3.0.20-beta` image and remains compatible with the
`stack-0.1.9` local-config layout.

`stack-0.1.11` upgrades the Kramerius API, curator worker and public worker to
`7.2.1.2`. Upstream release notes cover PDF page indexing, map search, SDNNT
license synchronization planning, synchronization process controls and ČDK
worker process changes. The release explicitly requires a Solr schema update and
core/collection reload for map search; this stack updates the tracked `search`
schema with the new exact-search, path-hierarchy, author-role and spatial fields.

`stack-0.1.12` upgrades the Kramerius web client v3 to `3.0.21-beta`. The
upstream release focuses on mobile-layout refinements, reader responsiveness,
page-search fixes, PDF viewer alignment, filter dialog loading behavior and CDK
source filtering. The runtime configuration shape was checked against
`trinera/cdk-client:3.0.21-beta`; this stack keeps local static configuration,
the same-origin auth bridge, the terms/login fallback and the square-corner UI
override.

`stack-0.1.13` upgrades the Kramerius web client v3 to `3.0.22-beta` and the
GigaTIFF server image to `0.3.2`. The web-client release refreshes visual
styling, switches the upstream font family to IBM Plex, adjusts dark-mode and
high-contrast behavior, improves dynamic search placeholders, source-library
selection and reader link handling. The local configuration shape remains
compatible with the previous stack. GigaTIFF `0.3.2` rebuilds the server image
with Grok `v20.3.9`, including upstream decompressor fixes while keeping the
hybrid JP2 `auto` backend policy.

`stack-0.1.14` upgrades the Kramerius web client v3 to `3.0.23-beta` and the
GigaTIFF server image to `0.3.3`. The web-client release continues the IBM Plex
typography cleanup, fixes applying some settings changes, reorganizes right
sidebar metadata, adds alternative title and ISMN display, and improves
convolute search/reader behavior. GigaTIFF `0.3.3` rebuilds the server image
with Grok `v20.3.10`.

`stack-0.1.15` upgrades the Kramerius API and both workers to `7.2.2.1`, the
web client to `3.0.29`, the required admin client to `1.6.2`, Process Manager
to `1.5.2`, and GigaTIFF to `0.3.4` with Grok `20.4.9`. It also updates
Dragonfly to `1.40.2`, the Kramerius and Process Manager PostgreSQL services to
`18.6`, and the Keycloak PostgreSQL service to the latest compatible PostgreSQL
14 patch release, `14.24`. The Keycloak database deliberately remains on major
version 14 for this bundle; moving it to a newer PostgreSQL major requires a
separate dump/restore migration.

Kramerius 7.2.2 introduces KAPP licence synchronization, so this stack adds the
`kapp-sync` Solr core from the upstream `v7.2.2.1` `installation.zip`. Its
managed schema replaces the removed Solr 10 `LowerCaseTokenizerFactory` with a
standard tokenizer followed by a lowercase filter. The existing GigaTIFF
search-schema fixes remain in place. Existing collections should be reindexed
when the new `containsLicenses` data is required. GigaTIFF `0.3.4` passed 60
Linux unit tests and a 30-case JP2 pixel comparison against both OpenJPEG and
Grok 20.3.10 before being pinned here.

`stack-0.1.16` upgrades the Kramerius API and both workers to `7.2.2.3`, the
web client to `3.0.30`, and GigaTIFF to `0.3.5` with Grok `20.4.12`.
Kramerius includes statistics-logging, OCR encoding, collection, IIIF-resource
and indexer fixes; the curator worker image is also smaller. The web-client
release reduces IIIF tile requests and improves immediate rendering, mobile
panels, watermarks, search snippets and document actions. The upstream
Kramerius `solr-9.x` directories from `7.2.2.1` and `7.2.2.3` were compared
file by file and are identical, so this maintenance update needs no Solr schema
replacement or reindex by itself. GigaTIFF passed all 60 Linux tests plus two
36-case JP2 pixel suites against OpenJPEG and Grok `20.4.9`; the hybrid `auto`
backend remains the default after first-load benchmarking.

`stack-0.1.17` upgrades the web client to `3.0.32`, GigaTIFF to `0.3.6`
with Grok `20.4.15`, and Dragonfly to `2.0.0`. The client includes the
`3.0.31` and `3.0.32` reader, IIIF tile, metadata, search and favorites fixes.
The upstream local-config shape was compared with `3.0.30`; no mandatory
JSON migration is needed for this single-library deployment. The stack retains
local configuration, the same-origin auth bridge, terms/login fallback,
GigaTIFF favicon and square-corner override, without replacing upstream light
or dark palettes. Kramerius API/workers, Solr and all PostgreSQL versions are
unchanged; this bundle itself does not require a schema update or reindex.

Before publication, Grok `20.4.15` passed all 60 Linux unit tests, all 36 JP2
pixel comparisons against OpenJPEG (maximum channel delta 1), and all 36
comparisons against Grok `20.4.12` with exact pixel equality. The suite covers
six small/medium JP2 files, including the earlier lossy RPCL regression;
the multi-gigabyte map masters are not included in this run. Dragonfly `2.0.0`
restored all 884 keys from a copy of the previous snapshot and passed response
cache hit/miss, byte-equality, per-identifier purge, TTL and readiness checks.

`stack-0.1.18` updates Kramerius and both workers to `7.2.2.4`, the web
client to `3.0.35`, and GigaTIFF to `0.3.7` with Grok `20.4.19`. It also
updates Dragonfly, Memcached, optional tools, Rust dependencies and build bases
to the versions listed above. The upstream Kramerius comparison contains no
Solr schema changes, so existing local schema fixes remain intact.

PostgreSQL healthchecks now wait for the final TCP listener, not the temporary
Unix-socket server used during `initdb`. All databases have a cold-start grace
period, and Keycloak/Kramerius/bootstrap wait for database health. This avoids
starting application services while first-run database initialization is still
in progress on a busy workstation.

The web client adds lock-based licences. Local configuration explicitly sets
`locks.idleTimeoutSec: 600` and `locks.warningSec: 60`; actual licence names,
reader limits and lock intervals remain controlled by Kramerius. The existing
disabled analytics/map integrations, same-origin auth bridge, terms/login,
branding and square-corner override are retained. Dragonfly's new daily version
check also sends deployment telemetry, so the stack explicitly disables it with
`--version_check=false`, retaining the 2 GiB bounded cache configuration.

The login-shortcut fallback now recognizes the English `Log in` and `Sign in`
labels, including wrapped whitespace. Otherwise it would overlap the native
header button in English. Seven dependency-free regression tests cover the
English/Czech labels, hidden native controls and existing sessions:

```powershell
node --test scripts/tests/login-shortcut.test.cjs
```

Local candidate verification used a fresh, empty Compose project on Docker
Desktop, not the ZimaBoard installation. Bootstrap completed with all five Solr
cores (`search`, `processing`, `logs`, `sdnnt-sync`, `kapp-sync`) and no core
initialization failures. The bootstrap probe for the logs core now checks its
actual `date` field instead of the nonexistent `created` field. API version,
anonymous user access, a Keycloak token followed by authenticated API access,
the terms page and the login redirect were checked. No digital documents were
imported. Dragonfly 2.0.2 passed response miss/hit and byte equality, per-image
purge, TTL expiry and readiness checks.

GigaTIFF's local Linux workspace passed 67 tests. The six-file JP2 suite passed
36 direct-Grok and 36 hybrid comparisons against OpenJPEG with maximum channel
delta 1; an executor-only comparison passed all 36 with exact pixel equality.
The large `mapa2` masters were not available on this PC. A controlled follow-up
isolated the first-load slowdown to Grok's embedded Mercury path, not the Rust
dependency refresh. The server image now defaults to `GRK_MERCURY=0`, retaining
classic Grok FFI and the hybrid `auto` backend policy. Its rebuilt image passed
all 36 comparisons against the previous Grok reference with exact pixel equality.
See the [GigaTIFF investigation report](https://github.com/bezverec/gigatiff/blob/e55904db3c1160b047f8d7d41ee88b50c01e95a6/docs/benchmarks/2026-10-22-grok.md)
for the benchmark matrix and limitations. Override the image environment with
`GRK_MERCURY=1` only for an explicit comparison. Large masters, other coding
modes and native-Linux load still need deployment-specific validation.

Infrastructure versions were last reviewed on 2026-10-22; that historical
review is not a claim they are still the newest upstream releases. The current
matrix at the top of this document is authoritative. Keycloak 22 is not current
upstream, and [PostgreSQL 14 support ended on 2026-11-12](https://www.postgresql.org/support/versioning/).
Replacing Keycloak and migrating its database requires a separate backed-up
integration upgrade. This test bundle does not perform that migration and must
not be treated as a production security baseline. Node stays on the
Angular-compatible 24 line rather than adopting an unsupported newer major.

## What This Stack Starts

- Kramerius 7.2.3 API and workers, with Process Manager 1.5.3.
- Separate PostgreSQL databases for Kramerius, Keycloak and the process manager.
- Solr 10 with user-managed cores.
- Keycloak for OAuth2 authentication.
- A small web-client auth shim for Keycloak login/token/logout routes.
- Kramerius web client with GigaTIFF branding.
- Kramerius admin client.
- GigaTIFF IIIF image server with Dragonfly response cache.
- Optional Dockhand and Dashy helper tools.

## Component Architecture

```mermaid
flowchart TB
    Browser["Browser"]
    subgraph Stack["GigaTIFF Kramerius Stack"]
        Web["Web client v3 / Nginx"]
        Admin["Admin client / Apache HTTPD"]
        Auth["Web-client auth shim"]
        Keycloak["Keycloak / OAuth2"]
        API["Kramerius API"]
        Solr["Solr / search indexes"]
        Akubra[("Akubra / object store")]
        Images[("TIFF / JP2 / audio files")]
        Giga["GigaTIFF / IIIF"]
        Cache["Dragonfly / bounded response cache"]
        PM["Process Manager"]
        Curator["Curator worker"]
        Public["Public worker"]
        Locks["Hazelcast / locks"]
        Memcache["Memcached / API cache"]
        KDB[("Kramerius PostgreSQL")]
        PDB[("Process PostgreSQL")]
        AuthDB[("Keycloak PostgreSQL")]
        Bootstrap["One-shot bootstrap / configuration and permissions"]
        Config[("Runtime configuration")]
        Dashy["Dashy / optional service links"]
        Dockhand["Dockhand / optional container management"]
    end
    Docker["Docker Engine / stack containers"]
    Browser --> Web
    Browser --> Admin
    Browser -->|"OAuth2 redirects"| Keycloak
    Browser -->|"configured API URL / API and IIIF"| API
    Web -->|"same-origin /search proxy when used"| API
    Admin --> API
    Web -->|"/auth proxy"| Auth
    Auth --> Keycloak
    Admin -->|"OAuth2"| Keycloak
    API -->|"token verification"| Keycloak
    Keycloak --> AuthDB
    API --> Solr
    API --> KDB
    API --> Akubra
    API --> Memcache
    API -->|"IIIF proxy / access checks"| Giga
    Giga -->|"read-only"| Images
    Giga --> Cache
    API --> PM
    PM --> PDB
    PM --> Curator
    PM --> Public
    Curator --> Akubra
    Curator --> Images
    Curator --> Solr
    Public --> Solr
    API --> Locks
    Curator --> Locks
    Bootstrap -.->|"initializes"| Config
    API --> Config
    Curator --> Config
    Public --> Config
    Browser -.-> Dashy
    Browser -.-> Dockhand
    Dockhand -.->|"Docker socket"| Docker
```

The browser loads the frontend from Nginx and calls the configured Kramerius API
URL for API and IIIF requests. Nginx also provides a same-origin `/search` proxy
and the `/auth` bridge; the selected API origin depends on runtime configuration.
Kramerius performs document access checks before forwarding image requests to
GigaTIFF. The image server reads the image directory without write access.
Akubra object storage, image files, databases, Solr indexes and cache volumes are
runtime data, not image contents. Bootstrap initializes configuration and
permissions once; it is not a continuously running service. Dashy only links to
services, while Dockhand has privileged access to the Docker socket and should
be limited to trusted administrators. Solid arrows show runtime communication;
dotted arrows show setup and optional management paths.

## Repository Layout

- `docker-compose.yml` - core Kramerius, Solr, Keycloak, workers, web client and admin client.
- `docker-compose.gigatiff.yml` - optional integrated GigaTIFF image server and Dragonfly cache.
- `docker-compose.tools.yml` - optional Dockhand and Dashy tools.
- `docker-compose.clean.yml` - clean-stack override for Buildah-built local images and bootstrap.
- `docker-compose.ghcr.yml` - clean-stack override for prebuilt GHCR images.
- `versions.toml` - stack version, component pins and GHCR image names.
- `Containerfile.clean-bootstrap` - small Debian Trixie bootstrap image for post-start checks and SQL helpers.
- `Dockerfile.auth-shim` - small Python auth bridge used by the web client.
- `mnt/import/.kramerius4` - Kramerius runtime configuration mounted into API and workers.
- `mnt/containers/solr/data` - Solr core configuration only, not generated indexes.
- `public/local-config` - web-client runtime configuration.
- `public/favicon.svg` - GigaTIFF favicon mounted into the web client.
- `ops/admin-client` - Docker build wrapper for the required admin client.
- `ops/auth-shim` - OAuth2 login/token/logout bridge for web-client v3.
- `ops/bootstrap` - clean-stack bootstrap entrypoint.
- `ops/web-client` - GigaTIFF web-client CSS and login fallback assets.
- `ops/keycloak/kramerius-realm.json` - disposable test realm import for Keycloak.
- `ops/dockhand/register-stack.sh` - Dockhand stack registration helper.
- `ops/dashy/conf.yml` - Dashy dashboard configuration.
- `ops/sql/grant-public-read.sql` - local test permission helper for public IMG_FULL access.
- `ops/sql/normalize-process-owners.sql` - local process manager owner cleanup helper.
- `scripts/build-clean-images.sh` - Buildah image builder for the clean stack.
- `scripts/build-ghcr-images.sh` - Buildah image builder using the public GHCR image tags.
- `scripts/prepare-clean-stack.sh` - creates a clean install directory from Git-managed files only.
- `scripts/configure-endpoints.*` - helpers for switching between localhost and LAN URLs.
- `scripts/grant-public-read.*` - helpers for applying the public read permission SQL.
- `scripts/normalize-process-owners.*` - helpers for fixing process owner JSON compatibility.

## Prerequisites

Install:

- Buildah on the Linux host that will build the clean local images.
- Docker with Compose v2.
- Git.
- PowerShell 7 or a POSIX shell, depending on which helper scripts you use.

Clone the required repositories side by side. Keep the source checkout and the
runtime deployment directory clearly separated; the examples use
`gigatiff-kramerius-stack-src` for the Git checkout and `gigatiff-kramerius`
for the live Compose stack.

```bash
mkdir services
cd services
git clone https://github.com/bezverec/gigatiff.git
git clone https://github.com/bezverec/gigatiff-kramerius-stack.git gigatiff-kramerius-stack-src
git clone https://github.com/ceskaexpedice/kramerius-admin-client.git
cd gigatiff-kramerius-stack-src
```

Expected layout:

```text
services/
  gigatiff/
  gigatiff-kramerius-stack-src/
  kramerius-admin-client/
```

The admin client checkout is required because the clean Buildah workflow builds
it from `../kramerius-admin-client`.

## Default Install

The preferred Linux installation path is the clean Buildah stack. Windows local
builds use the same clean configuration and Dockerfiles, as described below.

Do not copy a running Kramerius directory to create a new install. A live
directory may contain PostgreSQL data, Solr indexes, Akubra object-store files,
converted JP2 files, logs and caches. The Buildah workflow creates fresh images
and a fresh stack directory from Git-managed configuration only.

The clean workflow includes:

- Kramerius configuration.
- Solr schema fixes.
- Keycloak realm import.
- GigaTIFF-branded web-client files.
- Web-client login bridge for Keycloak.
- Integrated GigaTIFF image server and Dragonfly cache.
- Admin-client build output.
- Bootstrap checks and local test SQL helpers.

It deliberately excludes:

- imported NDK packages,
- generated JP2/TIFF image payloads,
- Akubra object-store data,
- PostgreSQL data,
- Solr index data,
- GigaTIFF response cache,
- logs or temporary files.

From the repository checkout, prepare a clean runtime directory:

```bash
./scripts/prepare-clean-stack.sh /home/bezverec/services/gigatiff-kramerius
cd /home/bezverec/services/gigatiff-kramerius
```

Configure endpoint URLs for the target host:

```bash
./scripts/configure-endpoints.sh 10.0.120.30 0.0.0.0
```

If another Kramerius stack is already running on the same host, set alternate
ports before running the helper:

```bash
WEB_CLIENT_PORT=2234 \
ADMIN_CLIENT_PORT=2235 \
KRAMERIUS_API_PORT=28088 \
KRAMERIUS_DEBUG_PORT=25005 \
KRAMERIUS_AJP_PORT=28009 \
KEYCLOAK_PORT=28990 \
SOLR_PORT=28983 \
LOCK_SERVER_PORT_1=25701 \
LOCK_SERVER_PORT_2=25702 \
LOCK_SERVER_PORT_3=25703 \
PROCESS_MANAGER_PORT=28082 \
CURATOR_WORKER_PORT=28084 \
PUBLIC_WORKER_PORT=28086 \
KRAMERIUS_DB_PORT=60432 \
PROCESS_DB_PORT=60433 \
GIGATIFF_PORT=38082 \
DOCKHAND_PORT=23000 \
DASHY_PORT=28080 \
./scripts/configure-endpoints.sh 10.0.120.30 0.0.0.0
```

Build clean local images with Buildah. The build script reads `.env`, so run
endpoint configuration before this step:

```bash
./scripts/build-clean-images.sh
```

The script builds:

```text
localhost/gigatiff-kramerius-web-client:clean
localhost/gigatiff-kramerius-auth-shim:clean
localhost/gigatiff-kramerius-admin-client:clean
localhost/gigatiff-kramerius-bootstrap:clean
```

By default, it also publishes those images into the local Docker daemon so
Docker Compose can run them. Set `PUSH_TO_DOCKER=0` if you only want Buildah
storage images.

### GHCR Images

The same stack can use prebuilt images from GitHub Container Registry instead
of local Buildah images.

Published image names for `stack-0.1.22`:

```text
ghcr.io/bezverec/gigatiff-kramerius-web-client:stack-0.1.22
ghcr.io/bezverec/gigatiff-kramerius-auth-shim:stack-0.1.22
ghcr.io/bezverec/gigatiff-kramerius-admin-client:stack-0.1.22
ghcr.io/bezverec/gigatiff-kramerius-bootstrap:stack-0.1.22
ghcr.io/bezverec/gigatiff-server:0.3.11
```

The immutable index digests and image source revisions are recorded in
[`releases/stack-0.1.22-images.json`](releases/stack-0.1.22-images.json).
Use `image@sha256:...` from that manifest when pinning a deployment by digest.
Attestation manifests may appear as `unknown/unknown` alongside the real
`linux/amd64` manifest; they are SBOM/provenance records, not extra platforms.

To publish them from GitHub Actions, run the `Publish GHCR Images` workflow or
push a tag named like `stack-0.1.22`. The workflow reads `versions.toml`, checks
out the pinned admin client and GigaTIFF revisions, builds Linux `amd64` images,
adds OCI metadata, and publishes SBOM/provenance attestations.

To build the same tags locally with Buildah:

```bash
./scripts/build-ghcr-images.sh
```

By default this builds the GHCR-tagged images and also publishes them into the
local Docker daemon. To push to GHCR from a logged-in Buildah session:

```bash
buildah login ghcr.io
PUSH_TO_GHCR=1 ./scripts/build-ghcr-images.sh
```

To run the stack from GHCR images instead of local Buildah images, add
`docker-compose.ghcr.yml` after the clean and GigaTIFF files and explicitly
disable local builds:

```bash
docker compose \
  -f docker-compose.yml \
  -f docker-compose.clean.yml \
  -f docker-compose.gigatiff.yml \
  -f docker-compose.ghcr.yml \
  up -d --pull always --no-build
```

The admin-client image is runtime-configured from `.env`, so the same GHCR image
works for localhost and LAN deployments.

Start the clean stack, including the GigaTIFF image server:

```bash
docker compose \
  -f docker-compose.yml \
  -f docker-compose.clean.yml \
  -f docker-compose.gigatiff.yml \
  up -d
```

Run the bootstrap checks and disposable test permission helpers:

```bash
docker compose \
  -f docker-compose.yml \
  -f docker-compose.clean.yml \
  --profile bootstrap run --rm clean-bootstrap
```

`clean-bootstrap` waits for PostgreSQL, Solr, Keycloak and the Kramerius API,
checks that the Solr schema contains the fields required by our fixes, verifies
that the `kramerius` realm exists, applies `ops/sql/grant-public-read.sql`, and
applies `ops/sql/normalize-process-owners.sql`.

The clean stack imports the test Keycloak realm automatically from:

```text
ops/keycloak/kramerius-realm.json
```

The imported disposable user is:

```text
username: krameriusAdmin
password: krameriusAdmin
```

When you want to include the optional helper tools in the same clean deployment,
compose the tools file as well:

```bash
docker compose \
  -f docker-compose.yml \
  -f docker-compose.clean.yml \
  -f docker-compose.gigatiff.yml \
  -f docker-compose.tools.yml \
  --profile tools up -d
```

Use a new target directory for every clean deployment. Do not run
`prepare-clean-stack.sh` over a directory that already contains a live database,
Solr index or imported documents.

## Local Windows Builds Without Actions

Buildah remains the default Linux build path. On Windows, the same Dockerfiles
can be built with Docker Desktop in Linux-container mode, without Actions,
WSL shell scripts or a registry login. Use a Docker Desktop installation with
the containerd image store so local images retain SBOM/provenance attestations.
This builds Linux `amd64` containers, not desktop ZIP releases.

Keep `gigatiff`, this stack checkout and `kramerius-admin-client` side by side.
The admin checkout must be clean and match the exact ref in `versions.toml`
(currently tag `v1.6.3`). GigaTIFF is deliberately built from the current local
worktree; its workspace version must match the lock. This permits testing an
uncommitted candidate without pretending it is a published immutable release.

```powershell
.\scripts\build-local-images.ps1 -BuildJobs 4
```

The script reads TOML with host Python or a container fallback, refreshes base images by
default, builds all five images and loads them into the local Docker engine.
Without `-Publish`, it never pushes images. Neither mode creates Git tags,
invokes Actions, prunes Docker data or changes running services. The local aliases used by `docker-compose.clean.yml`
are updated locally:

```text
localhost/gigatiff-kramerius-web-client:clean
localhost/gigatiff-kramerius-auth-shim:clean
localhost/gigatiff-kramerius-admin-client:clean
localhost/gigatiff-kramerius-bootstrap:clean
gigatiff-server:local
```

Versioned local tags follow `versions.toml` and may be ahead of the GHCR
release versions. Logs, Buildx metadata and `images.json` live under ignored
`.local-build/<timestamp>/`, including source revisions, dirty-worktree flags
and image IDs. Select a subset with `-Components web-client,auth-shim`;
use `-SkipPull` only when deliberately reusing already resolved base images.
The local build helper prefers host Python 3.11+ when available to read the
TOML manifests. Otherwise it uses the Python container fallback, so no host
Python installation is required. Windows Store aliases are not launched.

### Publish From Windows

After local verification, publish directly from Docker Desktop without using
GitHub Actions. First commit the GigaTIFF source, update `core.gigatiff_ref` in
`versions.toml` to that exact commit, and commit the stack. Push both source
commits to their repositories before publishing. The script rejects dirty
worktrees and a GigaTIFF revision that differs from the lock.

Authenticate interactively with a GitHub personal access token (classic) with
`write:packages`; do not put the token into scripts, logs or command arguments:

```powershell
docker login ghcr.io -u bezverec
.\scripts\build-local-images.ps1 -Publish -BuildJobs 4
```

`-Publish` replaces the local export with a registry push, retains SBOM and
provenance attestations, and records and verifies each remote image digest.
Only the five custom images are uploaded; databases, imported documents and
caches are not part of the images. The platform is Linux `amd64`, not a
multi-architecture release. It does not deploy or restart any running stack.
Keep the previous published tags in deployment defaults until all five uploads
have been verified, then update the GHCR override, `.env.example` and both
endpoint configuration helpers together.

For a loopback-only Docker Desktop test, keep Keycloak's browser URL and its
Docker-network alias consistent:

```powershell
.\scripts\configure-endpoints.ps1 -PublicHost 127.0.0.1 `
  -KeycloakPublicHost keycloak.localhost -KeycloakPort 8990
```

Browsers resolve `keycloak.localhost` to loopback, while containers resolve the
same name through the existing Docker network alias. Use port `8990` on both
sides for this setup. `127.0.0.1` in the backend's `keycloak.json` would instead
refer to the Kramerius container itself, breaking authenticated API calls even
when the browser can obtain a token. For LAN deployments, retain the reachable
host address and port configured by **Default Install**.

Reuse the configuration steps in **Default Install**, then run the prepared
runtime with `docker-compose.clean.yml` and `up -d --no-build`. Do not use the
GHCR override for local candidate tags: its `pull_policy: always` deliberately
requires published images. GHCR defaults now select the verified
`stack-0.1.22` / `0.3.11` images.

GigaTIFF's complete Linux test suite can also run locally without exporting a
large builder image:

```powershell
docker buildx build --target verify --output type=cacheonly `
  --build-arg GIGATIFF_BUILD_JOBS=4 ..\gigatiff
```

## Configuration

The clean stack is configured by `.env` plus mounted configuration files under
`mnt/import/.kramerius4`, `public/local-config` and `rewrite.config`.

Generate `.env` with `scripts/configure-endpoints.*`.

For a localhost-only workstation:

```bash
./scripts/configure-endpoints.sh 127.0.0.1 127.0.0.1
```

For a LAN host, for example ZimaBoard at `10.0.120.30`:

```bash
./scripts/configure-endpoints.sh 10.0.120.30 0.0.0.0
```

PowerShell equivalent:

```powershell
.\scripts\configure-endpoints.ps1 -PublicHost 10.0.120.30 -BindAddr 0.0.0.0
```

The helper updates:

- `.env`
- `mnt/import/.kramerius4/configuration.properties`
- `mnt/import/.kramerius4/keycloak.json`
- `mnt/import/.kramerius4/migration.properties`
- `public/local-config/config-main.json`
- `public/local-config/libraries.json`
- `rewrite.config`

The helper deliberately keeps two GigaTIFF addresses:

- `GIGATIFF_INTERNAL_BASE_URL` is written into `migration.properties` and is
  used by Kramerius and worker containers during import and image proxying.
- `http://<KRAMERIUS_PUBLIC_HOST>:<GIGATIFF_PORT>/iiif/3` is written into
  `rewrite.config` for browser-facing legacy IIP rewrites.

For the clean stack, keep `docker-compose.gigatiff.yml` running on
`GIGATIFF_PORT`. Imported Akubra datastreams store
`GIGATIFF_INTERNAL_BASE_URL`; if that URL points to
`host.docker.internal:<GIGATIFF_PORT>` but no GigaTIFF server listens there,
ordinary search endpoints can still return 200 while thumbnails, `IMG_FULL` and
`/search/iiif/.../info.json` return HTTP 500.

On Docker Desktop, the default internal URL is
`http://host.docker.internal:18082/iiif/3`. If you run the integrated GigaTIFF
service on the same Compose network and want containers to talk directly, set:

```bash
export GIGATIFF_INTERNAL_BASE_URL=http://gigatiff-server:8080/iiif/3
./scripts/configure-endpoints.sh 127.0.0.1 127.0.0.1
```

PowerShell equivalent:

```powershell
.\scripts\configure-endpoints.ps1 `
  -PublicHost 127.0.0.1 `
  -BindAddr 127.0.0.1 `
  -GigaTiffInternalBaseUrl http://gigatiff-server:8080/iiif/3
```

### Keycloak

The clean Buildah stack imports realm `kramerius` automatically from:

```text
ops/keycloak/kramerius-realm.json
```

The imported realm contains:

- public client `krameriusClient`,
- roles `common_users`, `public_users`, `kramerius_admin` and `k4_admins`,
- disposable user `krameriusAdmin` with password `krameriusAdmin`.

The test realm deliberately uses longer local-development session limits than
the Keycloak defaults:

```text
Access token lifespan:       3600 seconds
SSO session idle timeout:    28800 seconds
SSO session max lifespan:    86400 seconds
Client session idle timeout: 28800 seconds
Client session max lifespan: 86400 seconds
Login code lifespan:         1800 seconds
```

This avoids repeated automatic logout during longer Admin UI import and metadata
editing sessions.

Kramerius reads its Keycloak client settings from:

```text
mnt/import/.kramerius4/keycloak.json
mnt/import/.kramerius4/configuration.properties
```

The expected values are:

```properties
keycloak.realm=kramerius
keycloak.clientId=krameriusClient
keycloak.tokenurl=http://keycloak.localhost:8990/realms/kramerius/protocol/openid-connect/token
```

For a LAN clean stack, the generated token URL uses the LAN host instead, for
example:

```properties
keycloak.tokenurl=http://10.0.120.30:28990/realms/kramerius/protocol/openid-connect/token
```

and:

```json
{
  "realm": "kramerius",
  "auth-server-url": "http://keycloak.localhost:8990/",
  "resource": "krameriusClient",
  "verify-token-audience": false,
  "bearer-only": true,
  "public-client": true
}
```

`keycloak.localhost` is intentional for local Docker use: it is resolvable from
both the host browser and the Kramerius container when the browser runs on the
same machine. For LAN deployments, the endpoint helper defaults
`KEYCLOAK_PUBLIC_HOST` to `KRAMERIUS_PUBLIC_HOST`, for example
`10.0.120.30`, so OAuth redirects are reachable from other computers.

Override `KEYCLOAK_PUBLIC_HOST` explicitly only when Keycloak should be exposed
through a different DNS name or reverse proxy.

### Development Compose Workflow

The plain Compose workflow is kept for development and debugging only. It is not
the preferred clean installation path.

Use it when iterating on Compose files or local configuration in the repository
checkout:

```bash
docker compose up -d --build
```

Watch startup:

```bash
docker compose ps
docker compose logs -f --tail=100 kramerius
```

The first start can take a while because databases and Solr cores need to
initialize.

For a fresh machine, also check that the process manager and both workers are
running. Imports can be scheduled from the admin client even when workers are not
yet polling correctly:

```bash
docker compose ps processManager curatorWorker publicWorker
docker compose logs --tail=100 processManager curatorWorker publicWorker
```

If you use the development workflow without `docker-compose.clean.yml`, create
or import the Keycloak realm manually or adapt the clean realm import override
for your local workflow.

## GigaTIFF Server

If you already run GigaTIFF elsewhere, keep it listening on the configured
`GIGATIFF_PORT`, default `18082`.

To run the integrated GigaTIFF image server next to Kramerius:

```bash
docker compose \
  -f docker-compose.yml \
  -f docker-compose.clean.yml \
  -f docker-compose.gigatiff.yml \
  up -d --build gigatiff-server
```

The integrated GigaTIFF compose uses:

- Dragonfly response cache.
- `jpeg2000-grok-ffi` server feature.
- cache namespace `gigatiff-server-response-v14-grok22.1.0-classic`.
- OpenJPEG FFI for full-resolution JP2 tiles and Grok FFI for reduced JP2 tiles.

Check readiness:

```bash
curl "http://127.0.0.1:${GIGATIFF_PORT:-18082}/readyz"
curl "http://127.0.0.1:${GIGATIFF_PORT:-18082}/metrics"
```

## Optional Tools

Dockhand provides a lightweight Docker UI. Dashy provides a link dashboard.
Dashy browser links point to `127.0.0.1`, while its status checks use Docker
service names so they work from inside the Dashy container.

Run the tools from the clean stack directory so they join the same Compose
project and Docker network as Kramerius.

Start both:

```bash
docker compose -f docker-compose.tools.yml --profile tools up -d
```

If you want to start the clean stack, GigaTIFF and the tools in one command,
use:

```bash
docker compose \
  -f docker-compose.yml \
  -f docker-compose.clean.yml \
  -f docker-compose.gigatiff.yml \
  -f docker-compose.tools.yml \
  --profile tools up -d
```

Stop them:

```bash
docker compose -f docker-compose.tools.yml --profile tools down
```

Dashy config lives in:

```text
ops/dashy/conf.yml
```

Each Dashy item has two URLs:

- `url` is the browser-facing localhost URL opened when you click the item.
- `statusCheckUrl` is the container-facing URL used by Dashy health checks.

For example, the web client opens as `http://127.0.0.1:1234` in your browser,
but Dashy checks it from inside Docker as `http://web-client/`. If Dashy shows a
service as down while the browser link works, check that the service name in
`statusCheckUrl` matches the Compose service and that the tools were started
from this repo directory. Services from optional profiles, such as GigaTIFF, are
expected to show as down until that profile is running.

Dockhand gets the local compose stack registered automatically by
`dockhand-init`. The repo is mounted into the Dockhand container at:

```text
/workspace/gigatiff-kramerius
```

The registered stack points Dockhand at:

```text
/workspace/gigatiff-kramerius/docker-compose.yml
```

For the clean Buildah stack, add `docker-compose.clean.yml` in Dockhand when you
edit the registered stack.

If a `.env` file exists in the repository root, `dockhand-init` registers it as:

```text
/workspace/gigatiff-kramerius/.env
```

The Docker socket is mounted into Dockhand, so it should manage the local Docker
daemon directly. If Dockhand shows connection errors, first check:

```bash
docker compose -f docker-compose.tools.yml --profile tools logs dockhand-init
docker compose -f docker-compose.tools.yml --profile tools logs dockhand
```

`dockhand-init` is idempotent. Re-run it after changing stack paths or the `.env`
file:

```bash
docker compose -f docker-compose.tools.yml --profile tools up dockhand-init
```

If you deploy on a LAN host, update URLs in `ops/dashy/conf.yml` or regenerate
endpoint config first and adapt the dashboard manually.

Portainer is intentionally not part of this stack. Use Dockhand for this test
deployment to keep the operations surface small.

## Service URLs

With default localhost settings:

- Web client: `http://127.0.0.1:1234`
- Admin client: `http://127.0.0.1:1235`
- Kramerius API: `http://127.0.0.1:8088`
- Keycloak: `http://127.0.0.1:8990`
- Solr: `http://127.0.0.1:8983`
- GigaTIFF: `http://127.0.0.1:18082`
- Dockhand: `http://127.0.0.1:3000`
- Dashy: `http://127.0.0.1:18080`

For a LAN deployment, replace `127.0.0.1` with `KRAMERIUS_PUBLIC_HOST`.

Example ports used for the side-by-side ZimaBoard clean stack:

- Web client: `http://10.0.120.30:2234`
- Admin client: `http://10.0.120.30:2235`
- Kramerius API: `http://10.0.120.30:28088`
- Keycloak: `http://10.0.120.30:28990`
- Solr: `http://10.0.120.30:28983`

## Import Test Data

Put NDK import packages into:

```text
mnt/import/.kramerius4/convert
```

Generated conversion output is written under:

```text
mnt/imageserver/iip-data
```

Those directories are ignored by Git.

The import configuration is set for IIIF Image API 3 URLs:

```properties
convert.useImageServer=true
convert.imageServerTilesURLPrefix=http://host.docker.internal:18082/iiif/3
convert.imageServerImagesURLPrefix=http://host.docker.internal:18082/iiif/3
convert.imageServerSuffix.removeFilenameExtensions=false
convert.imageServerSuffix.tiles=
convert.imageServerSuffix.big=/full/max/0/default.jpg
convert.imageServerSuffix.thumb=/full/,128/0/default.jpg
convert.imageServerSuffix.preview=/full/,700/0/default.jpg
convert.imageServerDirectory=/mnt/imageserver/iip-data
convert.imageServerDirectorySubfolders=true
```

`convert.imageServerSuffix.tiles` must stay empty. Kramerius appends
`/info.json` itself when proxying IIIF tiles. If the stored `tiles-url` already
contains `/info.json`, Kramerius will request `.../info.json/info.json` and the
viewer will fail.

When an import finishes, check the follow-up index process as well as the import
process. A successful conversion can still be followed by a failed reindex if
Solr rejects a field:

```bash
docker compose logs --tail=200 curatorWorker
docker compose logs --tail=200 solr
```

If the admin client process list fails with `JSONObject["owner"] not a string.`,
run the owner normalization helper before retrying the process view:

```bash
./scripts/normalize-process-owners.sh
```

## Post-Install Public Access

After the first Kramerius boot and before testing public full-image access, run:

```bash
./scripts/grant-public-read.sh
```

PowerShell equivalent:

```powershell
.\scripts\grant-public-read.ps1
```

This applies `ops/sql/grant-public-read.sql`, granting root `a_read` to
`common_users` if it is missing. Without it, anonymous users may see thumbnails
but receive 403 for `IMG_FULL` or IIIF `info.json`.

## Local Fixes and Compatibility Notes

This test stack contains a few deliberate local fixes. They are part of the
reproducible setup, not accidental generated state.

### Solr 10 schema

The Solr configuration under:

```text
mnt/containers/solr/data
```

is tracked in Git on purpose. Do not replace it with a freshly generated empty
Solr core.

The file:

```text
mnt/containers/solr/data/MUST_BE_SYNC_WITH_PROJECT.txt
```

documents that the local Solr config should stay in sync with the upstream
Kramerius Solr 9.x installation profile:

```text
https://github.com/ceskaexpedice/kramerius/tree/master/installation/solr-9.x
```

The most important core for the web client is:

```text
mnt/containers/solr/data/search/conf/managed-schema
```

It includes fields used by the Kramerius/CDK web client detail and periodical
views, for example:

- `pid`
- `model`
- `accessibility`
- `root.pid`
- `own_parent.pid`
- `date.str`
- `date.min`
- `part.number.str`
- `issue.type.code`
- `licenses`
- `contains_licenses`
- `licenses.facet`

It also includes fields emitted by the Kramerius 7.2 indexer and by the
upstream Solr 9.x profile, for example:

- `authors.aut.facet`
- `authors.aut.identifiers`
- `coords.is_point`
- `coords.bbox`
- `date_instant.year`
- `subject_names_personal.search`
- `subject_names_corporate.facet`
- `subject_temporals.search`
- `subtype`

It also keeps copy rules used by license facets:

```xml
<copyField source="contains_licenses" dest="licenses.facet"/>
<copyField source="licenses" dest="licenses.facet"/>
<copyField source="licenses_of_ancestors" dest="licenses.facet"/>
```

If the schema is incomplete, the web client can load the root object but fail on
children/facet queries with HTTP 500 responses from Kramerius. A typical failing
query asks Solr for fields such as `date.str`, `own_parent.pid`,
`issue.type.code`, `licenses` or sorts by `date.min`. Import or reindex jobs can
also fail with Solr `unknown field` errors for newer indexer fields such as
`authors.aut.facet`, `authors.aut.identifiers` or spatial fields such as
`coords.bbox`.

When changing Solr schema files:

1. Stop Kramerius and Solr.
2. Keep `mnt/containers/solr/data/*/conf/managed-schema` under version control.
3. Remove generated Solr indexes only if you want a clean reindex.
4. Start Solr and Kramerius again.
5. Reindex or reimport affected objects.

For a quick schema sanity check:

```bash
grep -n 'own_parent.pid\|date.str\|licenses.facet\|authors.aut.identifiers\|coords.bbox\|subject_names_personal.search' \
  mnt/containers/solr/data/search/conf/managed-schema
```

The Czech Hunspell dictionary files referenced by `managed-schema` are tracked
with the Solr config so a fresh Solr core can start without missing analyzer
resources.

Kramerius `7.2.2` also adds the `kapp-sync` core. The upstream installation
archive uses `solr.LowerCaseTokenizerFactory`, which is no longer available in
Solr 10. The tracked `kapp-sync/conf/managed-schema` preserves its behavior with
`solr.StandardTokenizerFactory` followed by `solr.LowerCaseFilterFactory`.
Without this compatibility fix the core fails with `Error loading parsing
schema` and `ClassNotFoundException: solr.LowerCaseTokenizerFactory`.
`clean-bootstrap` verifies that the core loads and exposes its required `id`
field.

The `logs` core configuration is tracked as well. Kramerius writes access and
DNNT statistics there when documents and pages are opened. Its schema keeps
`date.str` as a string, year fields as integers and an `*_str` dynamic field for
Solr's schemaless copy-field processor. Without this, page access can still work
but Kramerius logs repeated Solr 500 errors such as:

```text
copyField dest :'date.str_str' is not an explicit field and doesn't match a dynamicField.
```

### Public `IMG_FULL` access

`ops/sql/grant-public-read.sql` is an idempotent local test helper. It grants
root `a_read` to `common_users`.

This fixes the local-test situation where thumbnails are visible, but anonymous
users are still denied full images and IIIF `info.json` with HTTP 403.

Apply it after the first boot:

```bash
./scripts/grant-public-read.sh
```

### Process manager owner JSON compatibility

Kramerius admin client expects process `owner` values to be strings. Local or
manual process calls can leave older rows with `owner` as `NULL` or empty, which
can surface in the admin client as:

```text
JSONObject["owner"] not a string.
```

Normalize existing rows after a clean rebuild or after manual process-manager
API calls:

```bash
./scripts/normalize-process-owners.sh
```

PowerShell equivalent:

```powershell
.\scripts\normalize-process-owners.ps1
```

### IIIF image URL suffixes

`mnt/import/.kramerius4/migration.properties` stores image-server URL suffixes.
The important values are:

```properties
convert.imageServerSuffix.tiles=
convert.imageServerSuffix.big=/full/max/0/default.jpg
convert.imageServerSuffix.thumb=/full/,128/0/default.jpg
convert.imageServerSuffix.preview=/full/,700/0/default.jpg
```

`convert.imageServerSuffix.tiles` must stay empty because Kramerius appends
`/info.json` when proxying IIIF tile metadata. If `/info.json` is stored in the
datastream already, requests can become `.../info.json/info.json`.

### Legacy IIP rewrite rules

`rewrite.config` maps old IIP-style requests to GigaTIFF IIIF Image API 3 URLs.
This lets Kramerius paths that still call `/fcgi-bin/iipsrv.fcgi` resolve to the
same JP2 files served by GigaTIFF.

Examples:

```text
FIF=...&HEI=128&CVT=jpeg  -> /iiif/3/.../full/,128/0/default.jpg
FIF=...&HEI=700&CVT=jpeg  -> /iiif/3/.../full/,700/0/default.jpg
FIF=...&CVT=jpeg          -> /iiif/3/.../full/max/0/default.jpg
iiif=.../info.json        -> /iiif/3/.../info.json
```

Run `scripts/configure-endpoints.*` again after changing the public host,
because it rewrites GigaTIFF URL prefixes in `rewrite.config`.

### Truncated thumbnail URLs

Some imported thumbnail URLs were observed to reach GigaTIFF as:

```text
/iiif/3/<identifier>/full/
```

instead of the complete:

```text
/iiif/3/<identifier>/full/,128/0/default.jpg
```

GigaTIFF contains a compatibility fallback for that truncated Kramerius
thumbnail form and treats it as a 128-pixel-high JPEG thumbnail. Without that
fallback, Kramerius reports thumbnail HTTP 500 errors because GigaTIFF correctly
rejects the incomplete IIIF URL with HTTP 400.

### Web client favicon and proxy behavior

The web client image is built through `Dockerfile.web-client-gigatiff` and uses:

```text
web-client-entrypoint.sh
web-client-nginx.conf
public/favicon.svg
public/local-config
ops/web-client/gigatiff-square.css
ops/web-client/gigatiff-login-shortcut.js
```

The entrypoint injects local runtime URLs and replaces the upstream favicon with
the GigaTIFF SVG. The nginx config proxies `/search/` to Kramerius and serves
legacy favicon paths from the same SVG to avoid stale browser icon references.

The entrypoint also injects a small GigaTIFF UI override. It keeps the current
web client functional, but makes the local test build visually sharper by
removing most rounded corners and by adding a visible login fallback button when
the upstream header does not render one. The fallback follows the upstream CDK
flow: from regular pages it opens `/pages/terms?returnUrl=...`, and from the
terms page it starts OAuth login through `/auth/login`.

### Web client auth bridge

The Kramerius web client v3 beta expects these same-origin routes:

```text
/auth/login
/auth/token
/auth/logout
```

Kramerius 7.2.x exposes a different authentication facade, so the stack runs a
small `auth-shim` service built from `Dockerfile.auth-shim`. The web-client
nginx configuration proxies both `/auth/*` and
`/search/api/client/v7.0/auth/*` to this shim.

The shim:

- redirects `/auth/login` to the configured Keycloak realm,
- exchanges `code` for tokens through the internal Keycloak URL,
- refreshes tokens through the same Keycloak token endpoint,
- redirects `/auth/logout` to Keycloak logout,
- exposes `/auth/healthz` for quick checks.

The public redirect target is controlled by:

```env
KEYCLOAK_PUBLIC_HOST=10.0.120.30
KEYCLOAK_PORT=8990
WEB_CLIENT_PORT=1234
```

For a LAN deployment, the expected quick check is:

```bash
curl http://127.0.0.1:1234/auth/healthz
curl -D - -o /dev/null "http://127.0.0.1:1234/auth/login?redirect_uri=http%3A%2F%2F10.0.120.30%3A1234%2Fauth%2Fcallback"
```

## Admin Client Notes

The stack expects `../kramerius-admin-client` to exist before `docker compose up`.

The admin build uses:

```text
ops/admin-client/Dockerfile.gigatiff
```

It injects local GigaTIFF and Kramerius URLs into:

```text
assets/shared/globals.js
```

If the public host or ports change, rerun `scripts/configure-endpoints.*` and
rebuild the admin client:

```bash
docker compose up -d --build admin-client
```

## Troubleshooting

Check stack status:

```bash
docker compose ps
docker compose logs --tail=100 kramerius
```

Check Keycloak:

```bash
docker compose ps keycloak_eduid
curl http://127.0.0.1:8990
```

Check web-client login bridge:

```bash
docker compose ps auth-shim web-client
curl http://127.0.0.1:1234/auth/healthz
curl -D - -o /dev/null "http://127.0.0.1:1234/auth/login?redirect_uri=http%3A%2F%2F127.0.0.1%3A1234%2Fauth%2Fcallback"
curl -fsS http://127.0.0.1:1234/ | grep -E 'gigatiff-square|gigatiff-login-shortcut'
```

Check GigaTIFF:

```bash
curl http://127.0.0.1:18082/readyz
curl http://127.0.0.1:18082/metrics
```

If login redirects still use `keycloak.localhost` from a LAN browser, or the web
client login button sends users to an unreachable host, rerun the endpoint
helper with the LAN host and restart Keycloak, Kramerius, auth-shim and the web
client:

```bash
./scripts/configure-endpoints.sh 10.0.120.30 0.0.0.0
docker compose -f docker-compose.yml -f docker-compose.clean.yml up -d keycloak_eduid kramerius auth-shim web-client admin-client
```

For the side-by-side ZimaBoard clean stack, keep the alternate ports in `.env`
when rerunning the helper.

Use one browser hostname consistently during login. Mixing `127.0.0.1`,
`localhost`, `keycloak.localhost` and a LAN IP in the same login flow can leave
stale Keycloak cookies and produce:

```text
Cookie not found. Please make sure cookies are enabled in your browser.
```

If that happens, close old login tabs, clear cookies for the Keycloak host you
are using, rerun `scripts/configure-endpoints.*` with the intended public hosts,
and rebuild/restart `web-client`, `admin-client`, `keycloak_eduid` and
`kramerius`.

If the web client still shows MZK/CDK data, verify the runtime config served by
the local nginx container:

```bash
curl http://127.0.0.1:1234/local-config/libraries.json
curl http://127.0.0.1:1234/local-config/config-main.json
```

The browser console should report that configuration was loaded for library
`gigatiff`, and API calls should go to `http://127.0.0.1:8088`, or to your
configured `KRAMERIUS_PUBLIC_HOST`. If not, rerun `scripts/configure-endpoints.*`,
rebuild `web-client`, and hard-refresh the browser.

If thumbnails load but the main image returns 403, apply:

```bash
./scripts/grant-public-read.sh
```

If IIIF `info.json` returns 500 and logs show a URL ending in
`info.json/info.json`, verify:

```properties
convert.imageServerSuffix.tiles=
```

Then re-import the affected object or patch existing Akubra FOXML datastreams.

If small thumbnails return 500 and Kramerius logs show a GigaTIFF URL ending in
`/full/`, make sure GigaTIFF includes the compatibility fallback for truncated
Kramerius thumbnail URLs.

## Automatic Startup and Recovery

All long-running core services, including both clients, GigaTIFF and Dragonfly,
use `restart: always`. Docker must itself be enabled at boot:

```bash
systemctl is-enabled docker
docker compose \
  -f docker-compose.yml -f docker-compose.clean.yml \
  -f docker-compose.gigatiff.yml -f docker-compose.ghcr.yml ps -a
```

Earlier Compose definitions omitted the restart policy on `web-client`,
`admin-client`, `gigatiff-server` and `gigatiff-dragonfly`. Docker defaulted these
to `no`, leaving them stopped after a host reboot while the API was running.
Apply the corrected definitions with `up -d --no-build`; editing a YAML file
alone does not update an existing container's policy. For an immediate temporary
repair, `docker update --restart always <container-name>` updates one existing
container without recreation, but the Compose definitions must also be fixed.

`always` resumes a manually stopped container when the Docker daemon next
restarts; it does not immediately undo an intentional `docker stop`. Optional
Dockhand and Dashy use `unless-stopped`, so explicitly stopped tools stay off
after reboot until started again. `clean-bootstrap` and `dockhand-init` are
one-shot jobs and deliberately retain `restart: "no"`; do not turn initialization
jobs into restart loops. Containers only in `Created` state also need a successful
initial start.

PostgreSQL healthchecks probe the final TCP listener. Compose waits for database
health before creating dependent services, and Keycloak has a 240-second startup
grace period. These are Compose startup gates, not a host-boot orchestrator:
daemon-driven restarts do not rerun Compose dependency ordering. Applications
must reconnect/retry when dependencies are temporarily unavailable, and an
`unhealthy` status alone does not make Docker restart a still-running process.
Inspect health and recent logs before restarting only an affected service.

Worker readiness is exposed under `/worker/api/manager/info` (ports 8084 and
8086 by default); Process Manager lists registered workers at
`/process-manager/api/node`. Do not reuse its `/api/profile` probe on workers:
that route does not exist there, and the upstream exception mapper can report
an unknown route as HTTP 500 instead of 404.

The expected restart policies are covered by:

```bash
node --test scripts/tests/compose-restart.test.cjs scripts/tests/login-shortcut.test.cjs
```

The Compose test renders the combined configuration and checks all persistent
services and one-shot exceptions. It skips only when Docker Compose is absent.
See [Docker restart policies](https://docs.docker.com/engine/containers/start-containers-automatically/)
and [Compose startup ordering](https://docs.docker.com/compose/how-tos/startup-order/).

The [2026-10-26 ZimaBoard deployment record](ops/deployments/2026-10-26-zimaboard.md)
documents the in-place update, backups, actual restart policies and targeted
automatic-recovery test. It explicitly distinguishes that test from a host reboot.
The [2026-12-09 update](ops/deployments/2026-12-09-zimaboard.md) verifies all 18
running stack/tool containers and their restart policies without rebooting the host.

## Upgrades

Choose explicitly between preserving an initialized runtime and creating a new,
empty test stack. Never use the clean-install/bootstrap recipe as a blanket
in-place upgrade of a library containing imported documents.

### In-Place GHCR Upgrade

1. Read upstream migration notes and the target `versions.toml`. A database,
   Keycloak or Solr major upgrade needs its own migration plan; a new image tag
   is not a database migration.
2. Back up the current `.env`, Compose files, local client configuration,
   Kramerius configuration/Akubra settings and Solr configuration. Record running
   image digests and the Solr document count. Preserve all data mounts and the
   existing Compose project name.
3. Pull the published images before the maintenance window. Compare GHCR
   digests with `releases/<stack-version>-images.json`. Keep the old images and
   configuration for rollback.
4. Quiesce application writers and take checked logical backups of the
   Kramerius, process-manager and Keycloak databases. Preserve image files,
   Akubra data, database directories, Solr indexes and named volumes in place.
5. Update the reviewed Compose definitions and release version variables in
   `.env`. Do not replace working host/port settings, realm contents, users,
   permissions or local configuration with clean-install defaults.
6. Render and validate the combined configuration, then apply it without a build:

```bash
# Run inside the existing runtime directory, retaining its project name.
docker compose \
  -f docker-compose.yml -f docker-compose.clean.yml \
  -f docker-compose.gigatiff.yml -f docker-compose.ghcr.yml config --quiet

docker compose \
  -f docker-compose.yml -f docker-compose.clean.yml \
  -f docker-compose.gigatiff.yml -f docker-compose.ghcr.yml \
  up -d --no-build --pull never
```

The second command assumes all target images have already been pulled. Do not
run `clean-bootstrap`, `prepare-clean-stack.sh`, `down -v`, or a fresh realm
initialization against this existing runtime. Validate API and client versions,
Keycloak login, Process Manager/workers, GigaTIFF readiness and a real page image.
Compare Solr document counts before/after, check logs, and verify the effective
restart policy on the actual containers, not just the source YAML.

### Fresh Empty Test Deployment

The following recipe creates a separate runtime without existing library data:

```bash
cd /home/bezverec/services/gigatiff-kramerius-stack-src
git pull --ff-only
./scripts/prepare-clean-stack.sh /home/bezverec/services/gigatiff-kramerius-new
cd /home/bezverec/services/gigatiff-kramerius-new
./scripts/configure-endpoints.sh 10.0.120.30 0.0.0.0
./scripts/build-clean-images.sh
docker compose \
  -f docker-compose.yml \
  -f docker-compose.clean.yml \
  -f docker-compose.gigatiff.yml \
  up -d
docker compose \
  -f docker-compose.yml \
  -f docker-compose.clean.yml \
  --profile bootstrap run --rm clean-bootstrap
```

For side-by-side testing, use alternate ports as shown in `Default Install`.
After the new stack is verified, switch external routing or bookmarks to the new
ports. Keep the previous stack directory until the new one is confirmed.

If an intentional in-place upgrade adds a new bind-mounted Solr core, grant the
Solr container write access before restarting it. Clean installs already do
this in `prepare-clean-stack.sh`:

```bash
chmod -R a+rwX mnt/containers/solr/data/<new-core>
```

Without this step the schema can load successfully while core creation still
fails with `AccessDeniedException: /var/solr/data/<new-core>/data`.

When changing Kramerius, Solr, Keycloak or admin-client versions:

- update `versions.toml`,
- update image tags in the Compose files,
- rebuild the Buildah images,
- republish GHCR images when the tested bundle changes,
- run `docker compose config --quiet`,
- run `clean-bootstrap` only for a new empty deployment, or a separately
  reviewed migration explicitly requiring it,
- check Solr logs for schema/index incompatibilities,
- reimport or reindex test documents if the Solr schema changed.

Do not copy old `mnt/containers/*` database or Solr index directories into a
clean upgrade unless you are explicitly testing an in-place data migration.

## Stop and Cleanup

Stop containers without deleting data:

```bash
docker compose -f docker-compose.yml -f docker-compose.clean.yml down
docker compose -f docker-compose.gigatiff.yml down
docker compose -f docker-compose.tools.yml --profile tools down
```

Runtime data lives under:

```text
mnt/
logs/
temp/
cache/
```

Delete those directories only when you intentionally want a fresh test instance.

## Local Test Credentials

These credentials are disposable and must not be reused in production:

- PostgreSQL Kramerius: `fedoraAdmin/fedoraAdmin`
- PostgreSQL process manager: `process/process`
- Keycloak admin: `keycloakAdmin/keycloakAdmin`
- Example Keycloak/Kramerius admin user: `krameriusAdmin/krameriusAdmin`

For production-like testing, replace all passwords, restrict bind addresses and
review every public port before exposing the stack.
