# ZimaBoard Upgrade: stack-0.1.21

Date: 2026-12-09. Result: deployed and verified in place.

## Release Identity

| Component | Previously Running | Deployed |
|---|---|---|
| Stack custom images | stack-0.1.18 | stack-0.1.21 |
| Kramerius API and both workers | 7.2.2.4 | 7.2.5 |
| Web client | Previous stack bundle | 3.0.42 |
| Admin client | Previous stack bundle | 1.6.5 |
| Process Manager | 1.5.2 | 1.5.3 |
| GigaTIFF server | 0.3.7 | 0.3.10 / Grok 21.2.0 |

The immutable [image lock](../../releases/stack-0.1.21-images.json) records all
five public Linux `amd64` OCI index digests, source revisions and the successful
[publication workflow](https://github.com/bezverec/gigatiff-kramerius-stack/actions/runs/48296591414).
Anonymous image access, SPDX SBOM and SLSA provenance were verified. The stack
release tag stays at `b973131ab003bd7a0db1fe6fddf372ec17a77f74`; the server image
source is `c2cce6b29d4ef9263579c50a8fdba20e94892d5e`. Later documentation and
default-promotion commits do not change these artifact identities.

Database majors and images, Keycloak, Solr, Dragonfly, Memcached, locks,
Dockhand and Dashy were not upgraded. The legacy Keycloak/PostgreSQL 14 migration
is still separate work, not implied by this application release.

## Runtime And Backups

The existing runtime remains `/home/bezverec/services/kramerius-test-clean`,
Compose project `kramerius-test-clean`. It was not renamed or recreated as a
clean stack. Existing Akubra stores, image roots, database volumes, index data,
realm/users, credentials and port assignments remain in place.

Private backup directory, mode 0700:

```text
/home/bezverec/services/backups/kramerius-before-stack-0.1.21-20261209
```

It contains runtime/configuration archives, original Solr configuration,
container inspection and image identities, pre-upgrade indexed PIDs and page PNG,
and checked custom-format dumps of the Kramerius, process and Keycloak databases.
Each dump was validated with `pg_restore --list`. Original dumps were reused,
not overwritten when resuming the migration. These are configuration/logical
database backups, **not a complete backup of imported documents or Solr index
files**. Those data directories were retained in place. Some application-owned
payload paths are not readable by the SSH user; no recursive permission changes
were made to work around that. Never commit the private inspection, environment
or backup files: they can contain credentials and tokens.

## Upgrade Procedure

1. Pulled and checked the four upstream API/worker/manager images and all five
   custom GHCR images before stopping application writers. Compared source
   labels, digests and effective Compose configuration; only the eight intended
   application images and GigaTIFF cache namespace changed.
2. Stopped API, curator/public workers, Process Manager and GigaTIFF. Took the
   logical database backups and a frozen, sorted list of all 728 indexed PIDs.
   Databases, Keycloak, Solr and unrelated applications stayed running.
3. Preserved the active search schema and changed only the search request
   default field from `text` to upstream's existing `text_ocr`. Reloaded search;
   no reindex or replacement of local search/processing fixes was performed.
4. Added the eight missing fields required by API 7.2.5 to the existing logs
   schema: `hrh_kramerius_client_url`, `hrh_kramerius_client_app`,
   `hrh_kramerius_client_version`, `hrh_kramerius_intent`, `log_format`,
   `stream_name`, `stream_mime`, `image_kind`. Definitions came from the pinned
   upstream schema; `hrh_kramerius_intent` is multivalued and `log_format` is an
   integer. Existing field/type definitions and historical records were retained.
5. Merged the web configuration rather than replacing it: retained LAN endpoints,
   authentication/Terms configuration, G branding and square controls; ensured
   `app.code` is included in `export.publicWorkerLibraries` and set
   `viewer.imageLoaderLimit=6`. Optional `coverAndContentRule` remains absent.
6. Selected `STACK_VERSION=stack-0.1.21` and `GIGATIFF_SERVER_VERSION=0.3.10` in
   the existing environment. Preserved hybrid `auto` and `GRK_MERCURY=0`.
7. Moved only the old `cache/gigatiff` response directory into the private backup,
   created an empty directory at the same mount path with the same permissions,
   and selected Dragonfly namespace `gigatiff-server-response-v13-grok21.2.0-classic`.
   The codec version is not in disk-cache keys: changing only the shared namespace
   would leave old disk responses available. No global cache purge was performed.
8. Validated the merged Compose configuration, then started the new Process
   Manager/GigaTIFF and the six remaining application services using targeted
   `up --no-deps --no-build --pull never --wait`. No clean bootstrap, `down -v`,
   realm reset, object-store migration or unrelated service restart was used.

### Solr Migration Recovery

The first schema API request used an unsupported top-level JSON array. Solr
requires command objects, for example `{"add-field": {...}}`. After correcting
that shape, Solr reported `Unable to persist managed schema`: the bind-mounted
schema belonged to the deployment user rather than the container's UID 8983.

The application writers remained stopped during recovery. The partially changed
search configuration was restored from its SHA-256-checked configuration backup
before resuming the guarded migration. Missing fields were then merged directly
into the deployment-user-owned logs XML, preserving the existing definitions
and file mode, followed by core reload. No database restoration or recursive
`chown` was needed. All eight live definitions were checked after reload.

For future maintenance, inspect schema persistence errors rather than repeatedly
retrying them. Do not copy a clean-install managed schema over an initialized
library, change ownership of the entire data tree, or restore databases merely
because a configuration step failed.

## Verification

All 30 deployment checks passed:

- API reports 7.2.5 both directly and through the same-origin web proxy.
- All 728 indexed documents and their complete sorted PID list match the frozen
  pre-upgrade snapshot; all eight logs fields and `text_ocr` are active.
- All 18 stack/tool containers are running, with health checks healthy where
  defined and restart policies `always` or `unless-stopped`. Infrastructure
  container IDs and start times match the pre-upgrade inventory.
- Process Manager answers and both curator/public workers are registered.
- Web/admin, Terms, OAuth callback, `/auth/logged-out`, favicon and square CSS
  return successfully. The login redirect uses reachable LAN Keycloak URLs;
  an existing configured admin token is accepted by Kramerius. No account or
  realm was reset. This is not a new interactive browser sign-in test.
- Web export/loader settings, existing endpoint/lock settings and published
  source revisions match the reviewed deployment configuration.
- GigaTIFF is ready, uses server 0.3.10, hybrid `auto`, `GRK_MERCURY=0`, the
  new shared-cache namespace and the same read-only `/data` image mount.
- Dockhand and Dashy remain available. No ProArc or other project was targeted.

The existing page `uuid:2b841719-996d-4245-82a0-a9d208bc9c53` returned IIIF metadata
and a 256 x 404 PNG through Kramerius before and after the upgrade. Comparing
every RGBA pixel found maximum RGB delta **1**, alpha delta **0**, and 1,066 changed
pixels. Grok dump of its source `uc_vkol-00b3q7_0005.jp2` confirms all three
components use `qmfbid=0, qntsty=2` (lossy). This passes the explicitly approved
lossy-only tolerance; it is not pixel-exact and is not an allowance for reversible
JP2, TIFF, alpha changes or nondeterministic concurrent output.

Before deployment, the exact published server image also passed the full local
350-PNG / 280-comparison / 84-concurrent-response matrix. The
[benchmark and quality report](https://github.com/bezverec/gigatiff/blob/main/docs/benchmarks/2026-12-09-grok.md)
retains the original 50 historical zero-tolerance mismatches, approved-policy
assessment, timing and memory limitations. The ZimaBoard check is functional
verification, not a new performance benchmark or exhaustive image-corpus test.

The host was **not rebooted** during this deployment. Restart policies were
inspected on actual containers; a full post-reboot recovery remains untested
by this update. No claim is made that Docker health checks alone restart an
unhealthy but still-running process.

## Unchanged LAN URLs

| Service | URL |
|---|---|
| Web client | http://10.0.120.30:1234 |
| Admin client | http://10.0.120.30:1235 |
| Kramerius API | http://10.0.120.30:8088/search/api/client/v7.0/info |
| GigaTIFF | http://10.0.120.30:18082 |
| Keycloak | http://10.0.120.30:8990 |
| Process Manager | http://10.0.120.30:8082/process-manager/api/profile |
| Dockhand | http://10.0.120.30:3000 |
| Dashy | http://10.0.120.30:18080 |

If rollback becomes necessary, stop application writers, review the archived
Compose/environment/Solr configuration and old image identities, and restore
only what is required for compatibility. Keep data mounts and project identity.
Do not blindly restore a logical database dump over newer user changes or start
an older core against a schema it cannot use. The old response cache is retained
for review, not automatically mixed into the new codec namespace.
