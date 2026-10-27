# ZimaBoard In-Place Deployment, 2026-10-26

## Scope

The existing initialized Kramerius installation at `10.0.120.30` was upgraded
in place to the core `stack-0.1.18` bundle. No clean installation, bootstrap,
database-major migration, realm reset, data-directory rename, or host reboot
was performed. Unrelated ProArc and other projects were not restarted.
The local experimental z2000 builds were not deployed.

Runtime directory: `/home/bezverec/services/kramerius-test-clean`.
Compose project: `kramerius-test-clean`.
These legacy names were deliberately preserved to retain bind paths, named
volumes and container identity. New installations use the names in the main
README; do not rename an initialized runtime as part of a patch upgrade.

## Deployed Components

| Component | Before | After |
| --- | --- | --- |
| Kramerius API | 7.2.2.3 | 7.2.2.4 |
| Curator/public workers | 7.2.2.3 | 7.2.2.4 |
| Web client | Previous local clean build | Published stack-0.1.18, upstream 3.0.35 |
| Admin client/auth shim | Previous local clean builds | Published stack-0.1.18 |
| GigaTIFF | Previous local image | Published 0.3.7, classic Grok 20.4.19, hybrid auto policy |
| Dragonfly | 2.0.0 | 2.0.2, version-check telemetry disabled |
| Memcached | Previous `latest` image | 1.6.45-trixie |

PostgreSQL stays on 18.6 for the library/process databases and 14.24 for
Keycloak; Solr stays on 10.0.0, Process Manager on 1.5.2, and the existing
Keycloak/Hazelcast versions are preserved. Optional Dockhand/Dashy instances
were left on their existing images and configuration, not upgraded in this
deployment. Both are running and healthy.

All five GHCR images, including the unused bootstrap image, were pulled and
their repository digests checked against
[`stack-0.1.18-images.json`](../../releases/stack-0.1.18-images.json).
The GigaTIFF image was checked for `GRK_MERCURY=0`. Source Compose definitions
include the local restart-policy fix described below; the image artifacts
themselves were not rebuilt or republished.

## Backups and Application

Backups are stored on ZimaBoard with a private directory and restrictive umask:

```text
/home/bezverec/services/backups/kramerius-before-stack-0.1.18-20261026/
```

They include runtime Compose files and `.env`, local web/ops configuration,
top-level Kramerius/Akubra configuration, the original container inspection,
the pre-upgrade API response and Solr count, and three custom-format PostgreSQL
dumps. API, both workers and Process Manager were stopped before the database
backups. Each dump was checked using `pg_restore --list` before proceeding.

Observed dump disk usage was 44 KiB for the library database, 20 KiB for Process
Manager and 232 KiB for Keycloak. These are **logical database/configuration
backups, not a full backup of digital documents, Akubra payloads or Solr indexes**.
Those existing data paths and all named volumes were preserved in place.

Prepared scripts, checksums and the release manifest remain at:

```text
/home/bezverec/services/_incoming/stack-0.1.18-20261026/
```

The old Compose file checksums and `.env` checksum were verified before applying
the change. Reviewed root Compose files and release metadata replaced their old
counterparts. Only `STACK_VERSION`, `GIGATIFF_SERVER_VERSION` and missing client
lock defaults were changed in local runtime settings. Hostnames, ports, users,
permissions, realm contents and library storage were not reset.

The active file set is:

```bash
docker compose -p kramerius-test-clean \
  -f docker-compose.yml -f docker-compose.clean.yml \
  -f docker-compose.gigatiff.yml -f docker-compose.ghcr.yml \
  up -d --no-build --pull never
```

Always retain the GHCR override when managing this deployment; omitting it
selects the local/clean image tags instead. `--pull never` is appropriate only
after the required images have been pulled and verified. No `down -v`,
`--remove-orphans`, `prepare-clean-stack.sh` or `clean-bootstrap` was run.
Compose may call the separately managed tools "orphans"; they must not be
removed as part of the core update.

The old images, container metadata, configuration archives and database dumps
provide rollback material. Restore configuration and reviewed image identities
in a maintenance window; database restoration is a separate operation when
required, not an automatic step. Do not rerun the one-off apply script blindly
or restore an old dump over new user changes.

## Startup Fix

Docker was already enabled at host boot. However, four persistent services had
effective policy `restart=no`: `web-client`, `admin-client`, `gigatiff-server`
and `gigatiff-dragonfly`. They had been stopped for several days and did not
return with the API after reboot. Both source Compose definitions and effective
deployed policies now use `restart=always` for these services.

The update also applies final-TCP-listener PostgreSQL healthchecks, healthy
database dependency gates and the Keycloak startup grace period from the
prepared bundle. One-shot jobs still use `restart=no`; optional tools retain
`unless-stopped` and therefore respect an explicit manual stop.

All 16 long-running core containers were verified running with `restart=always`.
Both optional tool containers were running/healthy with `unless-stopped`.
To check actual recovery, nginx in the web container was gracefully quit using
`nginx -s quit`, not an engine-level `docker stop`. Docker restarted the same
container automatically, its restart count changed from 0 to 1, and HTTP
recovered. No other core container had an unexpected restart during verification.

This is a targeted process-recovery check and configuration audit, **not a full
host-reboot test**. Docker daemon restart ordering is not Compose dependency
ordering; recheck application readiness after a future host reboot. The host
was deliberately not rebooted because unrelated services share it.

## Verification

The final verification script passed all 21 checks:

- API reports 7.2.2.4; the web's same-origin API proxy reports the same version.
- Solr contains **728 records before and after** the upgrade.
- Anonymous user access, web/admin pages, terms and both callback routes respond.
- LAN API/admin endpoints and client lock defaults remain correct.
- GigaTIFF readiness, Dockhand, Dashy and Process Manager respond successfully.
- Both worker `/worker/api/manager/info` routes respond and both workers are
  registered with Process Manager.
- OAuth discovery and login redirect use reachable `10.0.120.30:8990` URLs.
- The configured test admin obtains a token accepted by Kramerius. Credentials
  and tokens are not written to verification output.
- Favicon and the square-corner CSS remain available.
- An existing page's IIIF metadata and actual 256x404 PNG render succeed.

The non-secret check results and page image are saved in the backup directory
as `verification.json` and `verified-page.png`. The local Node suite also passed
all eight tests, including the combined Compose restart-policy regression test.

The worker's readiness route is not `/worker/api/profile`. A probe to that
nonexistent route caused an upstream 404 to be mapped to HTTP 500 during
verification; it was not a worker startup failure. The correct route was
confirmed from the installed endpoint annotations and successful responses.

## Current LAN URLs

| Service | URL |
| --- | --- |
| Web client | http://10.0.120.30:1234 |
| Admin client | http://10.0.120.30:1235 |
| API | http://10.0.120.30:8088/search |
| Keycloak | http://10.0.120.30:8990 |
| GigaTIFF | http://10.0.120.30:18082 |
| Dashy | http://10.0.120.30:18080 |
| Dockhand | http://10.0.120.30:3000 |
