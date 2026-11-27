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
  assert.equal(read('Dockerfile.web-client-gigatiff').split(/\r?\n/)[0],
    `FROM ${versions.core.kramerius_web_client_base_image}`);
  for (const script of ['scripts/configure-endpoints.sh', 'scripts/configure-endpoints.ps1', '.env.example']) {
    assert.ok(read(script).includes(`STACK_VERSION=${versions.stack.version}`), script);
    assert.ok(read(script).includes(`GIGATIFF_SERVER_VERSION=${versions.core.gigatiff_server_version}`), script);
  }
  const override = read('docker-compose.ghcr.yml');
  assert.ok(override.includes(`STACK_VERSION:-${versions.stack.version}`));
  assert.ok(override.includes(`GIGATIFF_SERVER_VERSION:-${versions.core.gigatiff_server_version}`));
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
