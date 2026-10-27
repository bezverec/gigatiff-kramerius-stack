const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { test } = require('node:test');

const root = path.resolve(__dirname, '../..');
const available = spawnSync('docker', ['compose', 'version'], { encoding: 'utf8' });

test('persistent stack services declare daemon-restart policies', {
  skip: available.status !== 0 ? 'Docker Compose is not installed' : false,
}, () => {
  const files = [
    'docker-compose.yml', 'docker-compose.clean.yml',
    'docker-compose.gigatiff.yml', 'docker-compose.ghcr.yml',
    'docker-compose.tools.yml',
  ];
  const args = ['compose', '--project-directory', root];
  for (const file of files) args.push('-f', path.join(root, file));
  args.push('--profile', 'tools', '--profile', 'bootstrap', 'config', '--format', 'json');
  const result = spawnSync('docker', args, { encoding: 'utf8', cwd: root });
  assert.equal(result.status, 0, result.stderr);
  const { services } = JSON.parse(result.stdout);
  for (const [name, service] of Object.entries(services)) {
    if (['clean-bootstrap', 'dockhand-init'].includes(name)) {
      assert.equal(service.restart, 'no', `${name} must remain a one-shot job`);
    } else if (['dockhand', 'dashy'].includes(name)) {
      assert.equal(service.restart, 'unless-stopped', `${name} must respect explicit opt-out`);
    } else {
      assert.equal(service.restart, 'always', `${name} must restart with Docker`);
    }
  }
});
