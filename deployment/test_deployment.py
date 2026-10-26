"""Exercise deployment failure boundaries using fake tools; never connects to a server."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parent.parent
SHA = "a" * 40

MOCK_DOCKER = r'''#!/usr/bin/env python3
import json, os, sys
args = sys.argv[1:]
mode = os.environ['SCENARIO']
with open(os.environ['COMMAND_LOG'], 'a') as f:
    f.write(json.dumps(args) + '\n')
if args[:1] == ['ps']:
    if any('publish=3100' in a for a in args) and mode == 'port-conflict':
        print('mthreads-prod')
    elif any('label=com.docker.compose.project=' in a for a in args) and mode != 'low-memory':
        print('texzora-existing')
if 'compose' in args:
    if 'pull' in args and mode == 'pull-failure':
        sys.exit(1)
    if 'ps' in args and '--all' in args:
        if mode in ('backup-failure', 'success', 'proxy-success', 'proxy-validation-failure', 'role-failure', 'migration-failure'):
            print('texzora-db')
    if 'ps' in args and 'proxy' in args and mode in ('proxy-success', 'proxy-validation-failure'):
        print('texzora-proxy')
    if 'caddy' in args and 'validate' in args and mode == 'proxy-validation-failure':
        sys.exit(1)
    if 'migrate' in args and mode == 'migration-failure':
        sys.exit(1)
    if 'psql' in args and mode == 'role-failure':
        sys.exit(1)
    if 'pg_dump' in args:
        if mode == 'backup-failure':
            sys.exit(1)
        sys.stdin.read()  # Docker exec can consume its caller's stdin unless explicitly closed.
        print('simulated-database-archive')
'''

class DeploymentBoundaries(unittest.TestCase):
    def run_scenario(self, mode, via_stdin=False):
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp).resolve()
            app = home / 'texzora'
            tools = home / 'bin'
            (app / 'deployment').mkdir(parents=True)
            tools.mkdir()
            for name in ('deploy.sh', 'preflight.sh', 'backup.sh', 'provision-runtime.py'):
                text = (ROOT / 'deployment' / name).read_text()
                (app / 'deployment' / name).write_text(text.replace('/home/deploy/texzora', str(app)))
            (app / '.env').write_text('DATABASE_PASSWORD=private-test-value\nIMAGE_TAG=old\n')
            (app / '.env').chmod(0o600)
            (app / 'compose.prod.yml').write_text((ROOT / 'compose.prod.yml').read_text())
            mocks = {
                'docker': MOCK_DOCKER,
                'flock': '#!/bin/sh\nexit 0\n',
                'stat': '#!/bin/sh\necho 600\n',
                'free': '#!/bin/sh\nexit 0\n',
                'df': '#!/bin/sh\necho "Filesystem Blocks Used Available"\necho "test 20000000 0 16000000"\n',
                'ss': '#!/bin/sh\nexit 0\n',
                'curl': '#!/bin/sh\ncase "$*" in *unknown-restaurant*) printf 404 ;; esac\nexit 0\n',
                'awk': '#!/bin/sh\ncase "$*" in *MemAvailable*) echo 1000 ;; *) cat >/dev/null; echo 16000000 ;; esac\n',
            }
            for name, content in mocks.items():
                f = tools / name
                f.write_text(content)
                f.chmod(0o755)
            log = home / 'commands.jsonl'
            env = dict(os.environ, PATH=str(tools) + os.pathsep + os.environ['PATH'],
                       COMMAND_LOG=str(log), SCENARIO=mode)
            command = ['bash', str(app / 'deployment/deploy.sh'), SHA]
            extra = {}
            if via_stdin:
                command = ['bash', '-s']
                extra['input'] = f"bash '{app / 'deployment/deploy.sh'}' '{SHA}'\n" + "printf 'AFTER_DEPLOY\\n'\n"
            result = subprocess.run(command, env=env, capture_output=True, text=True, **extra)
            self.assertTrue(log.exists(), result.stderr + result.stdout)
            calls = [json.loads(line) for line in log.read_text().splitlines()]
            # Every Compose operation (other than version) must explicitly select Texzora.
            for call in calls:
                if call[0] == 'compose' and 'version' not in call:
                    self.assertIn('-p', call)
                    self.assertEqual(call[call.index('-p') + 1], 'texzora-prod')
                    self.assertIn('compose.prod.yml', call)
                self.assertFalse(any(a in ('rm', 'prune', 'down', 'stop', 'restart') for a in call))
            current = app / 'releases/current'
            release = current.read_text().strip() if current.exists() else None
            dumps = list((app / 'backups').glob('*.dump')) if (app / 'backups').exists() else []
            partials = list((app / 'backups').glob('*.partial')) if (app / 'backups').exists() else []
            return result, calls, release, len(dumps), len(partials)

    def test_foreign_port_owner_blocks_before_pull(self):
        result, calls, release, _, _ = self.run_scenario('port-conflict')
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(any('pull' in call or 'up' in call for call in calls))
        self.assertIsNone(release)

    def test_insufficient_first_deployment_memory_blocks(self):
        result, calls, release, _, _ = self.run_scenario('low-memory')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('available RAM', result.stderr)
        self.assertFalse(any('up' in call for call in calls))
        self.assertIsNone(release)

    def test_pull_failure_leaves_running_services_untouched(self):
        result, calls, release, _, _ = self.run_scenario('pull-failure')
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(any('up' in call for call in calls))
        self.assertIsNone(release)

    def test_backup_failure_blocks_migrations_and_cleans_partial_dump(self):
        result, calls, release, dumps, partials = self.run_scenario('backup-failure')
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(any('up' in call for call in calls))
        self.assertIsNone(release)
        self.assertEqual((dumps, partials), (0, 0))

    def test_database_dump_does_not_consume_remote_shell_commands(self):
        result, _, release, _, _ = self.run_scenario('success', via_stdin=True)
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        self.assertIn('AFTER_DEPLOY', result.stdout)
        self.assertEqual(release, SHA)

    def test_success_backs_up_before_up_and_records_release(self):
        result, calls, release, dumps, partials = self.run_scenario('success')
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        dump_at = next(i for i, call in enumerate(calls) if 'pg_dump' in call)
        up_at = next(i for i, call in enumerate(calls) if 'up' in call)
        self.assertLess(dump_at, up_at)
        self.assertEqual(release, SHA)
        self.assertEqual((dumps, partials), (1, 0))

    def test_runtime_role_failure_blocks_application_release(self):
        result, calls, release, _, _ = self.run_scenario('role-failure')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('role provisioning failed', result.stderr)
        self.assertFalse(any('up' in c and '--wait-timeout' in c for c in calls))
        self.assertIsNone(release)

    def test_migration_failure_preserves_running_application_release(self):
        result, calls, release, _, _ = self.run_scenario('migration-failure')
        self.assertNotEqual(result.returncode, 0)
        self.assertTrue(any('migrate' in c for c in calls))
        self.assertFalse(any('up' in c and '--wait-timeout' in c for c in calls))
        self.assertIsNone(release)

    def test_existing_proxy_is_validated_then_reloaded(self):
        result, calls, release, _, _ = self.run_scenario('proxy-success')
        self.assertEqual(result.returncode, 0, result.stderr)
        validate = next(i for i, c in enumerate(calls) if 'caddy' in c and 'validate' in c)
        proxy_up = next(i for i, c in enumerate(calls) if 'up' in c and 'proxy' in c)
        reload = next(i for i, c in enumerate(calls) if 'caddy' in c and 'reload' in c)
        self.assertLess(validate, proxy_up)
        self.assertLess(proxy_up, reload)
        self.assertEqual(release, SHA)

    def test_invalid_proxy_config_does_not_recreate_proxy_or_mark_release(self):
        result, calls, release, _, _ = self.run_scenario('proxy-validation-failure')
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(any('proxy' in c and ('up' in c or 'reload' in c) for c in calls))
        self.assertIsNone(release)

if __name__ == '__main__':
    unittest.main(verbosity=2)
