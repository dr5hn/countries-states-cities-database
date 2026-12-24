"""Exercise the workflow's actual path filter on full Git diffs, without Actions or network access."""
import os
import subprocess
import tempfile
import unittest
from pathlib import Path


class HistoryFetch(unittest.TestCase):
    """The workflow's own fetch step brings every historical file of a merge preview, or fails."""

    def test_every_version_arrives(self):
        """Renamed, deleted, changed and pull request files are all present afterwards, and a lost origin stops the step."""
        workflow = Path(__file__).resolve().parents[3] / '.github/workflows/ledger-migrations.yml'
        step = workflow.read_text().split('- name: Fetch historical contribution data', 1)[1].split('        run: |\n', 1)[1]
        step = '\n'.join(line[10:] for line in step.split('\n\n', 1)[0].splitlines())
        with tempfile.TemporaryDirectory() as d:
            origin, clone = Path(d) / 'origin', Path(d) / 'clone'
            origin.mkdir()
            git = lambda where, *args: subprocess.run(['git', '-C', str(where), *args], check=True, capture_output=True, text=True).stdout
            git(origin, 'init', '-q', '-b', 'master')
            for key, value in (('user.email', 'test@example.invalid'), ('user.name', 'test'),
                               ('uploadpack.allowFilter', 'true'), ('uploadpack.allowAnySHA1InWant', 'true')):
                git(origin, 'config', key, value)
            cities = origin / 'contributions/cities'
            cities.mkdir(parents=True)
            for version in range(4):
                (cities / 'A B.json').write_text(f'spaces {version}')
                (cities / f'{version}.json').write_text(f'renamed or deleted {version}')
                (cities / f'{version - 1}.json').unlink(missing_ok=True)
                git(origin, 'add', '-A')
                git(origin, 'commit', '-qm', str(version))
            git(origin, 'checkout', '-qb', 'pull')
            (cities / 'PULL.json').write_text('added by the pull request')
            git(origin, 'add', '-A')
            git(origin, 'commit', '-qm', 'pull')
            git(origin, 'checkout', '-q', 'master')
            git(origin, 'merge', '-q', '--no-ff', '-m', 'preview', 'pull')
            subprocess.run(['git', 'clone', '-q', '--no-checkout', '--filter=blob:none', origin.as_uri(), str(clone)], check=True)
            missing = lambda: [x for x in git(clone, 'rev-list', '--objects', '--missing=print', 'HEAD').split() if x[0] == '?']
            run = lambda: subprocess.run(['bash', '--noprofile', '--norc', '-eo', 'pipefail', '-c', step], cwd=clone,
                                         capture_output=True, env={**os.environ, 'RUNNER_TEMP': d}).returncode
            self.assertEqual(len(missing()), 9)
            git(clone, 'remote', 'set-url', 'origin', (Path(d) / 'nowhere').as_uri())
            self.assertNotEqual(run(), 0)
            git(clone, 'remote', 'set-url', 'origin', origin.as_uri())
            self.assertEqual((run(), missing()), (0, []))
            self.assertEqual(run(), 0)   # nothing left to fetch is not an error


class RequiredCheck(unittest.TestCase):
    """The required job reports on every PR and only its expensive walk is conditional."""

    def test_triggers_and_path_filter(self):
        """Data, docs, generated-only and a large file list all reach the expected branch."""
        workflow = Path(__file__).resolve().parents[3] / '.github/workflows/ledger-migrations.yml'
        text = workflow.read_text()
        self.assertIn('on:\n  pull_request:\n\npermissions:', text)
        self.assertNotIn('    paths:', text)
        self.assertNotIn('    if:', text.split('    steps:')[0])
        self.assertIn("if: steps.paths.outputs.relevant == 'true'", text)
        script = text.split("python3 - <<'PY'\n", 1)[1].split('\n          PY', 1)[0]
        script = '\n'.join(line[10:] for line in script.splitlines())
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            git = lambda *args: subprocess.run(['git', '-C', d, *args], check=True, capture_output=True)
            git('init', '-q')
            git('config', 'user.email', 'test@example.invalid')
            git('config', 'user.name', 'test')
            (root / 'README.md').write_text('base')
            git('add', '.')
            git('commit', '-qm', 'base')
            base = git('rev-parse', 'HEAD').stdout.decode().strip()
            for paths, expected in ((['README.md'], False), (['json/cities.json'], False),
                                    (['contributions/cities/XX.json'], True),
                                    (['migrations/release_meta.json'], True),
                                    (['bin/scripts/release/migrations.py'], True),
                                    (['.github/workflows/ledger-migrations.yml'], True),
                                    ([f'generated/{i}.txt' for i in range(310)] + ['migrations/events.jsonl'], True)):
                with self.subTest(paths=paths[-1]):
                    git('reset', '--hard', base)
                    git('clean', '-fdq')
                    for name in paths:
                        p = root / name
                        p.parent.mkdir(parents=True, exist_ok=True)
                        p.write_text('changed')
                    git('add', '.')
                    git('commit', '-qm', 'candidate')
                    output = root / 'output'
                    subprocess.run(['python3', '-c', script], cwd=d, check=True, capture_output=True,
                                   env={**os.environ, 'GITHUB_OUTPUT': str(output)})
                    self.assertEqual(output.read_text(), f'relevant={str(expected).lower()}\n')
