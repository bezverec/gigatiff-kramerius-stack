const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');

const root = path.resolve(__dirname, '../..');
const parsed = spawnSync(process.platform === 'win32' ? 'python' : 'python3', [
  '-c', 'import json,pathlib,tomllib;print(json.dumps(tomllib.loads(pathlib.Path("versions.toml").read_text(encoding="utf-8"))))',
], { cwd: root, encoding: 'utf8' });
assert.equal(parsed.status, 0, parsed.stderr);
const versions = JSON.parse(parsed.stdout);
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const publishedLocks = fs.readdirSync(path.join(root, 'releases'))
  .filter(name => /^stack-\d+\.\d+\.\d+-images\.json$/.test(name))
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
const published = JSON.parse(read(`releases/${publishedLocks.at(-1)}`));
const publishedServer = published.images.find(image => image.image.startsWith('ghcr.io/bezverec/gigatiff-server:'));
assert.ok(publishedServer, 'Published release must identify its server image');
const publishedServerVersion = publishedServer.image.split(':').at(-1);

test('Compose services and web image match the version lock', () => {
  const result = spawnSync('docker', ['compose', '-f', 'docker-compose.yml', '-f',
    'docker-compose.clean.yml', '-f', 'docker-compose.gigatiff.yml', 'config', '--format', 'json'],
  { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const { services } = JSON.parse(result.stdout);
  assert.equal(services.kramerius.image, versions.core.kramerius_api_image);
  assert.equal(services.curatorWorker.image, versions.services.curator_worker);
  assert.equal(services.publicWorker.image, versions.services.public_worker);
  assert.equal(services.processManager.image, versions.services.process_manager);
  assert.equal(services.krameriusPostgres.image, versions.services.postgresql);
  assert.equal(services.processPostgres.image, versions.services.postgresql);
  assert.equal(services.keycloakPostgres_eduid.image, versions.services.keycloak_postgresql);
  assert.equal(services.solr.image, versions.services.solr);
  assert.equal(services.memcached.image, versions.services.memcached);
  assert.equal(services['gigatiff-dragonfly'].image, versions.services.dragonfly);
  assert.equal(read('Dockerfile.web-client-gigatiff').split(/\r?\n/)[0],
    `FROM ${versions.core.kramerius_web_client_base_image}`);
  for (const script of ['scripts/configure-endpoints.sh', 'scripts/configure-endpoints.ps1', '.env.example']) {
    assert.ok(read(script).includes(`STACK_VERSION=${published.stack_version}`), script);
    assert.ok(read(script).includes(`GIGATIFF_SERVER_VERSION=${publishedServerVersion}`), script);
  }
  const override = read('docker-compose.ghcr.yml');
  assert.ok(override.includes(`STACK_VERSION:-${published.stack_version}`));
  assert.ok(override.includes(`GIGATIFF_SERVER_VERSION:-${publishedServerVersion}`));
});

test('new cover/content preview rule is not enabled without a matching backend policy', () => {
  const config = JSON.parse(read('public/local-config/config-main.json').replace(/^\uFEFF/, ''));
  assert.equal(config.coverAndContentRule, undefined);
});

test('statistics schema includes typed Kramerius 7.2.5 access-log fields', () => {
  const result = spawnSync(process.platform === 'win32' ? 'python' : 'python3', [
    '-c', 'import json,xml.etree.ElementTree as E; r=E.parse("mnt/containers/solr/data/logs/conf/managed-schema").getroot(); print(json.dumps({n.attrib["name"]: n.attrib for n in r.findall("field")}))',
  ], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const fields = JSON.parse(result.stdout);
  const bootstrap = read('ops/bootstrap/bootstrap.sh');
  for (const name of ['hrh_kramerius_client_url', 'hrh_kramerius_client_app',
    'hrh_kramerius_client_version', 'hrh_kramerius_intent', 'log_format',
    'stream_name', 'stream_mime', 'image_kind']) {
    assert.equal(fields[name].type, name === 'log_format' ? 'int' : 'string', name);
    assert.equal(fields[name].multiValued, name === 'hrh_kramerius_intent' ? 'true' : 'false', name);
    assert.ok(bootstrap.includes(`require_field "logs" "${name}"`), name);
    assert.ok(bootstrap.indexOf(`require_field "logs" "${name}"`) <
      bootstrap.indexOf('wait_for_http "Kramerius API"'), 'Check schema before waiting for a core that refuses to start without it');
    for (const attribute of ['indexed', 'stored', 'docValues']) {
      assert.equal(fields[name][attribute], 'true', `${name}.${attribute}`);
    }
  }
});

test('web exports target the local public worker and tile loading is bounded', () => {
  const config = JSON.parse(read('public/local-config/config-main.json').replace(/^\uFEFF/, ''));
  assert.ok(config.export.publicWorkerLibraries.includes(config.app.code));
  assert.ok(Number.isInteger(config.viewer.imageLoaderLimit));
  assert.ok(config.viewer.imageLoaderLimit > 0 && config.viewer.imageLoaderLimit <= 6);
});

test('admin image installs its exact lock without implicit registry advisory queries', () => {
  assert.ok(read('ops/admin-client/Dockerfile.gigatiff').includes('RUN npm ci --no-audit --no-fund'));
});

test('OAuth callback and confirmed-logout routes reach the SPA, not the auth proxy', () => {
  const nginx = read('web-client-nginx.conf');
  for (const route of ['/auth/callback', '/auth/logged-out']) {
    assert.ok(nginx.includes(`location = ${route} {\n        try_files /index.html =404;\n    }`)
      || nginx.includes(`location = ${route} {\r\n        try_files /index.html =404;\r\n    }`));
  }
  assert.ok(nginx.includes('proxy_pass http://auth-shim:8080/auth/;'));
});

test('Solr default search field follows the Kramerius 7.2.3 OCR fix', () => {
  const result = spawnSync(process.platform === 'win32' ? 'python' : 'python3', [
    '-c', 'import json,xml.etree.ElementTree as E; r=E.parse("mnt/containers/solr/data/search/solrconfig.xml").getroot(); print(json.dumps([n.text for n in r.findall("initParams/lst/str[@name=\'df\']")]))',
  ], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), ['text_ocr']);
});

test('GHCR workflow propagates locked codec and base-image versions', () => {
  const workflow = read('.github/workflows/publish-ghcr.yml');
  assert.ok(workflow.includes('EXPECTED_GIGATIFF_VERSION: ${{ needs.versions.outputs.gigatiff_server_version }}'));
  assert.ok(workflow.includes('if actual != expected:'));
  for (const [key, output, arg] of [
    ['grok', 'grok_ref', 'GROK_REF'],
    ['rust', 'rust_image', 'RUST_IMAGE'],
    ['debian', 'debian_image', 'DEBIAN_RUNTIME_IMAGE'],
  ]) {
    assert.ok(workflow.includes(`"${output}": data["build"]["${key}"]`));
    assert.ok(workflow.includes(`${output}: \${{ steps.versions.outputs.${output} }}`));
    assert.ok(workflow.includes(`${arg}=\${{ needs.versions.outputs.${output} }}`));
  }
});
