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

test('GHCR workflow propagates locked codec and base-image versions', () => {
  const workflow = read('.github/workflows/publish-ghcr.yml');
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
