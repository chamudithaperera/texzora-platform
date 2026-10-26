#!/usr/bin/env python3
"""Provision the private restricted PostgreSQL login without logging its password."""
from pathlib import Path
import secrets
import subprocess
import sys
import tempfile
import os

env_file = Path(sys.argv[1] if len(sys.argv) > 1 else '.env')
compose_file = sys.argv[2] if len(sys.argv) > 2 else 'compose.prod.yml'
project = sys.argv[3] if len(sys.argv) > 3 else 'texzora-prod'
lines = env_file.read_text().splitlines()
values = dict(line.split('=', 1) for line in lines if '=' in line and not line.lstrip().startswith('#'))
password = values.get('DATABASE_RUNTIME_PASSWORD') or secrets.token_urlsafe(48)
# Passwords generated here contain no SQL metacharacters. Existing secrets are quoted as literals.
literal = "'" + password.replace("'", "''") + "'"
sql = """DO $$ BEGIN
IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='texzora_runtime') THEN
CREATE ROLE texzora_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
END IF;
END $$;
ALTER ROLE texzora_runtime WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS PASSWORD """ + literal + ";\n"
result = subprocess.run(['docker','compose','--env-file',str(env_file),'-p',project,'-f',compose_file,'exec','-T','db','psql','-v','ON_ERROR_STOP=1','-U','texzora','-d','texzora'],input=sql,text=True,capture_output=True)
if result.returncode:
    # Never include SQL or psql diagnostics: they may contain the secret statement.
    raise SystemExit('Runtime database role provisioning failed; deployment stopped before app startup.')
lines = [line for line in lines if not line.startswith('DATABASE_RUNTIME_PASSWORD=')]
with tempfile.NamedTemporaryFile(mode='w', dir=env_file.parent, prefix='.runtime-env-', delete=False) as temp:
    temp.write('\n'.join(lines) + '\nDATABASE_RUNTIME_PASSWORD=' + password + '\n')
    temp.flush()
    os.fsync(temp.fileno())
os.replace(temp.name, env_file)
env_file.chmod(0o600)
print('Restricted Texzora runtime database login is ready.')
