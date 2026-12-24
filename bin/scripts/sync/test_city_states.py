"""Tests for the reference checks (city_states.py) and their use before the import resets tables or the sync writes
files (v5: cities without a state). Run with the sync's other tests: python3 -m unittest discover bin/scripts/sync"""
import contextlib
import io
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from city_states import check_references

COUNTRIES = [{'id': 233, 'iso2': 'US'}, {'id': 244, 'iso2': 'EH'}]
STATES = [{'id': 1457, 'country_id': 233, 'country_code': 'US', 'iso2': 'LA'}]


def city(**k):
    """A Western Sahara city with no state, overridden by k."""
    return {'id': 1, 'name': 'X', 'country_id': 244, 'country_code': 'EH', 'state_id': None, 'state_code': None, **k}


US_CITY = city(id=2, country_id=233, country_code='US', state_id=1457, state_code='LA')


class CheckReferencesTest(unittest.TestCase):
    """Every rule, with one valid case for each kind of city."""

    def test_valid_cities_pass(self):
        """A stateless city of a country with no states and a normal city both pass."""
        self.assertEqual(check_references(COUNTRIES, STATES, [city(), US_CITY]), [])

    def assertProblem(self, expected, countries=COUNTRIES, states=STATES, cities=()):
        """Assert one of the errors contains the expected text."""
        errors = check_references(countries, states, list(cities))
        self.assertTrue(any(expected in e for e in errors), f'{expected!r} not in {errors}')

    def test_city_rejections(self):
        """Missing keys, half pairs, wrong types, unknown states, other countries, wrong codes and countries."""
        cases = {
            'required': {k: v for k, v in city().items() if k != 'state_code'},
            'no state, but country US has states': city(country_id=233, country_code='US'),
            'both be set or both be null': city(state_code='LA'),
            'not a positive integer': city(country_id=233, country_code='US', state_id='1457', state_code='LA'),
            'does not exist': city(country_id=233, country_code='US', state_id=99, state_code='LA'),
            'belongs to country US, not EH': city(state_id=1457, state_code='LA'),
            'does not match state': city(country_id=233, country_code='US', state_id=1457, state_code='XX'),
            'do not name one known country': city(country_id=999999),
        }
        for expected, record in cases.items():
            self.assertProblem(expected, cities=[record])
        self.assertProblem('do not name one known country', cities=[city(country_code='US')])
        self.assertProblem('not a positive integer', cities=[city(country_id=233, country_code='US', state_id=True, state_code='LA')])

    def test_country_id_types(self):
        """True, '244', 244.0, a fraction or no country_id never pass as a country (True == 1 as a dictionary key)."""
        for bad in (True, '244', 244.0, 244.5, None):
            self.assertProblem(f'country_id {bad!r} is not a positive integer', cities=[city(country_id=bad)])
        self.assertProblem('country_id None is not a positive integer',
                           cities=[{k: v for k, v in city().items() if k != 'country_id'}])
        for bad in (True, 233.0, '233'):
            self.assertProblem(f'state 1457: country_id {bad!r} is not a positive integer', states=[dict(STATES[0], country_id=bad)])
        # True would otherwise find country 1
        self.assertProblem('country_id True is not a positive integer', countries=COUNTRIES + [{'id': 1, 'iso2': 'AF'}],
                           cities=[city(country_id=True, country_code='AF')])

    def test_inventory_rejections(self):
        """A wrong country or state inventory is refused instead of being used to decide who has states."""
        self.assertProblem('id or iso2 is duplicated', countries=COUNTRIES + [{'id': 245, 'iso2': 'US'}])
        self.assertProblem('two-letter iso2', countries=COUNTRIES + [{'id': 246, 'iso2': 'usa'}])
        self.assertProblem('id is duplicated', states=STATES + [dict(STATES[0], iso2='LB')])
        self.assertProblem('country_id None is not a positive integer', states=[{'id': 1457, 'iso2': 'LA', 'country_code': 'US'}],
                           cities=[city(country_id=233, country_code='US')])
        self.assertProblem('country_id 999 is not a known country', states=[dict(STATES[0], country_id=999)])
        self.assertProblem("country_code 'EH' is not US", states=[dict(STATES[0], country_code='EH')])
        self.assertProblem('has no state code', states=[dict(STATES[0], iso2=None)])


def mysql_available():
    """Whether the importer's database driver is installed (it is in CI)."""
    try:
        import mysql.connector  # noqa: F401
        return True
    except ImportError:
        return False


@unittest.skipUnless(mysql_available(), 'mysql-connector-python is not installed')
class ImporterTest(unittest.TestCase):
    """The importer refuses before resetting any table."""

    def setUp(self):
        """Contribution files in a temporary folder and an importer with a stub cursor."""
        from import_json_to_mysql import JSONToMySQLImporter
        self.previous = Path.cwd()
        self.temp = tempfile.TemporaryDirectory()
        os.chdir(self.temp.name)
        self.addCleanup(self.temp.cleanup)
        self.addCleanup(os.chdir, self.previous)
        for path, rows in {'countries/countries.json': COUNTRIES, 'states/states.json': STATES}.items():
            Path('contributions', path).parent.mkdir(parents=True, exist_ok=True)
            Path('contributions', path).write_text(json.dumps(rows))
        Path('contributions/cities').mkdir()
        self.importer = JSONToMySQLImporter.__new__(JSONToMySQLImporter)
        self.importer.cursor = Mock()

    def preflight(self, cities, nullable='YES'):
        """Run the preflight on these cities with the state columns reported as nullable or not."""
        Path('contributions/cities/XX.json').write_text(json.dumps(cities))
        self.importer.cursor.fetchall.return_value = [{'Field': 'state_id', 'Null': nullable}, {'Field': 'state_code', 'Null': nullable}]
        with contextlib.redirect_stdout(io.StringIO()):
            self.importer.preflight_city_states()

    def test_preflight(self):
        """Valid data passes; a bad country or pair fails; a stateless city needs the migration's nullable columns."""
        self.preflight([city(), US_CITY])
        for bad in (city(country_id=999999), city(country_id=244, country_code='US'), city(state_code='LA')):
            with self.assertRaisesRegex(ValueError, 'reference problems'):
                self.preflight([bad])
        with self.assertRaisesRegex(ValueError, 'run migration 20261014000000'):
            self.preflight([city()], nullable='NO')
        self.preflight([US_CITY], nullable='NO')   # no stateless city: the migration is not needed

    def test_same_rows_checked_and_imported(self):
        """Both checks and writes must use one snapshot, even if files change after validation."""
        import import_json_to_mysql as module
        path = Path('contributions/cities/XX.json')
        path.write_text(json.dumps([US_CITY]))
        stub = Mock()
        stub.reset_tables.side_effect = lambda: path.write_text('invalid')
        stub.import_counties.return_value = stub.import_cities.return_value = stub.import_postcodes.return_value = 1
        with patch.object(module, 'JSONToMySQLImporter', return_value=stub), patch.object(sys, 'argv', ['import']), \
                patch.object(os, 'chdir'), contextlib.redirect_stdout(io.StringIO()):
            module.main()
        refs = stub.preflight_city_states.call_args.args[0]
        self.assertIs(stub.preflight_counties.call_args.args[0], refs)
        self.assertIs(stub.import_countries.call_args.args[0], refs[0])
        self.assertIs(stub.import_states.call_args.args[0], refs[1])
        self.assertIs(stub.import_cities.call_args.args[0], refs[2])
        self.assertEqual(refs[2], [US_CITY])

    def test_main_never_resets_after_a_failed_preflight(self):
        """The command stops with exit 1 and calls neither reset nor any import."""
        import import_json_to_mysql as module
        calls = []

        class Fake:
            """Records each importer step; the reference preflight fails."""

            def __init__(self, **_):
                """Accepts the connection arguments."""

            def __getattr__(self, name):
                """Every other step records its name and returns a count."""
                return lambda *a: calls.append(name) or 0

            def preflight_city_states(self, references):
                """Fails as a bad reference would."""
                calls.append('preflight_city_states')
                raise ValueError('1 reference problems')

        with patch.object(module, 'JSONToMySQLImporter', Fake), patch.object(sys, 'argv', ['import']), \
                patch.object(os, 'chdir'), contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            with self.assertRaises(SystemExit) as stop:
                module.main()
        self.assertEqual(stop.exception.code, 1)
        self.assertNotIn('reset_tables', calls)
        self.assertFalse([c for c in calls if c.startswith('import_')])


@unittest.skipUnless(mysql_available(), 'mysql-connector-python is not installed')
class ImporterCommandTest(ImporterTest):
    """The real command, with the real preflights and a stub database, stops before any reset for each bad country id."""

    def test_bad_country_ids_never_reset(self):
        """For each invalid country id the command exits 1 having called no reset, truncate or import."""
        import import_json_to_mysql as module
        calls = []

        class Recording(module.JSONToMySQLImporter):
            """The real importer with a stub connection; reset, imports and close are only recorded."""

            def __init__(self, **_):
                """No database: a stub cursor answers the column query."""
                self.conn, self.cursor = Mock(), Mock()
                self.cursor.fetchall.return_value = []

            def __getattribute__(self, name):
                """Record and skip every step that would write."""
                if name == 'reset_tables' or name.startswith(('import_', 'truncate')) or name == 'close':
                    return lambda *a: calls.append(name) or 0
                return super().__getattribute__(name)

        for bad in (True, '244', 244.0, 244.5, None):
            calls.clear()
            Path('contributions/cities/EH.json').write_text(json.dumps([city(country_id=bad)]))
            with patch.object(module, 'JSONToMySQLImporter', Recording), patch.object(sys, 'argv', ['import']), \
                    patch.object(os, 'chdir'), contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
                with self.assertRaises(SystemExit) as stop:
                    module.main()
            self.assertEqual(stop.exception.code, 1, bad)
            self.assertEqual(calls, ['close'], bad)


@unittest.skipUnless(mysql_available(), 'mysql-connector-python is not installed')
class ColumnTypeTest(unittest.TestCase):
    """Link columns added to an older database get their declared type, whatever the records hold."""

    def setUp(self):
        """An importer that reports no existing columns."""
        from import_json_to_mysql import JSONToMySQLImporter
        self.importer = JSONToMySQLImporter.__new__(JSONToMySQLImporter)
        self.importer.get_table_columns = lambda table: {'id': 'int'}

    def types(self, table, records):
        """Column types the importer would add for these records."""
        return self.importer.detect_new_columns(table, records)

    def test_declared_links(self):
        """All-null, mixed, all-present and late values give the declared type; a sample never relaxes country_id."""
        for values in ([None, None], [None, 1], [1, 1], [None] * 150 + [1], [1]):
            records = [{'state_id': v, 'county_id': v, 'parent_id': v, 'country_id': v} for v in values]
            got = self.types('cities', records)
            self.assertEqual(got['state_id'], 'MEDIUMINT UNSIGNED DEFAULT NULL', values)
            self.assertEqual(got['county_id'], 'MEDIUMINT UNSIGNED DEFAULT NULL', values)
            self.assertEqual(got['parent_id'], 'INT UNSIGNED DEFAULT NULL', values)
            self.assertEqual(got['country_id'], 'MEDIUMINT UNSIGNED NOT NULL', values)
        self.assertEqual(self.types('counties', [{'state_id': 1}])['state_id'], 'MEDIUMINT UNSIGNED DEFAULT NULL')   # v5: several regions
        self.assertEqual(self.types('states', [{'parent_id': None}])['parent_id'], 'INT UNSIGNED DEFAULT NULL')

    def test_inferred_links_count_omitted_keys(self):
        """An undeclared link is nullable when any record lacks a value, an omitted key included."""
        self.assertEqual(self.types('cities', [{'zone_id': 1}, {}])['zone_id'], 'MEDIUMINT UNSIGNED DEFAULT NULL')
        self.assertEqual(self.types('cities', [{'zone_id': 1}] * 150 + [{'zone_id': None}])['zone_id'],
                         'MEDIUMINT UNSIGNED DEFAULT NULL')
        self.assertEqual(self.types('cities', [{'zone_id': 1}, {'zone_id': 2}])['zone_id'], 'MEDIUMINT UNSIGNED NOT NULL')
        self.assertEqual(self.types('cities', [{'zone_id': None}])['zone_id'], 'MEDIUMINT UNSIGNED DEFAULT NULL')


@unittest.skipUnless(mysql_available(), 'mysql-connector-python is not installed')
class SyncTest(unittest.TestCase):
    """The sync writes the state keys, null included, and writes nothing when a pair is invalid."""

    def setUp(self):
        """A temporary folder and a sync with a stub cursor serving these rows."""
        from sync_mysql_to_json import MySQLToJSONSync
        self.previous = Path.cwd()
        self.temp = tempfile.TemporaryDirectory()
        os.chdir(self.temp.name)
        self.addCleanup(self.temp.cleanup)
        self.addCleanup(os.chdir, self.previous)
        self.sync = MySQLToJSONSync.__new__(MySQLToJSONSync)
        self.sync.cursor = Mock()

    def run_sync(self, rows, extra_columns=()):
        """Serve the cities rows (grouped by country), countries and states, then sync."""
        columns = ['id', 'name', 'state_id', 'state_code', 'country_id', 'country_code', *extra_columns]
        answers = {'SHOW COLUMNS': [{'Field': c} for c in columns], 'DISTINCT': [{'country_code': c, 'country_id': i} for c, i in sorted({(r['country_code'], r['country_id']) for r in rows})],
                   'FROM countries': COUNTRIES, 'FROM states': STATES}
        state = {}

        def execute(query, params=None):
            """Remember which rows the next fetchall returns."""
            key = next((k for k in answers if k in query), None)
            state['rows'] = answers[key] if key else [r for r in rows if (r['country_id'], r['country_code']) == params]

        self.sync.cursor.execute.side_effect = execute
        self.sync.cursor.fetchall.side_effect = lambda: state['rows']
        with contextlib.redirect_stdout(io.StringIO()):
            return self.sync.sync_cities()

    def test_ambiguous_file_is_rejected_before_writing(self):
        """Two IDs for one code must never overwrite the same country file."""
        with self.assertRaisesRegex(ValueError, 'one country_id'):
            self.run_sync([US_CITY, dict(US_CITY, country_id=999)])
        self.assertFalse(Path('contributions/cities/US.json').exists())

    def test_round_trip_and_refusal(self):
        """Null state keys are written; a US city with no state stops the sync before any file is written."""
        self.run_sync([city(), US_CITY])
        eh = json.loads(Path('contributions/cities/EH.json').read_text())
        self.assertEqual((eh[0]['state_id'], eh[0]['state_code']), (None, None))
        Path('contributions/cities/EH.json').unlink()
        Path('contributions/cities/US.json').unlink()
        with self.assertRaisesRegex(ValueError, 'no city file was written'):
            self.run_sync([city(), dict(US_CITY, state_id=None, state_code=None)])
        self.assertEqual(list(Path('contributions/cities').iterdir()), [])

    def test_new_row_without_id_round_trips(self):
        """A contributed city with no id comes back with only its new id added, not with every empty column."""
        from check_round_trip import compare
        contributed = {k: v for k, v in US_CITY.items() if k != 'id'}
        kept = city(id=5, name='Y', country_id=233, country_code='US', state_id=1457, state_code='LA', type='city')
        Path('contributions/cities').mkdir(parents=True)
        before = json.dumps([kept, contributed], indent=2) + '\n'
        Path('contributions/cities/US.json').write_text(before)
        rows = [dict(kept, translations=None), dict(US_CITY, id=7, type=None, translations=None)]
        self.run_sync(rows, extra_columns=('type', 'translations'))
        after = json.loads(Path('contributions/cities/US.json').read_text())
        self.assertEqual(after[1], {'id': 7, **contributed})
        self.assertEqual(compare('contributions/cities/US.json', json.loads(before), after), [])

    def test_new_state_and_country_without_id_round_trip(self):
        """A contributed state or country comes back as written, before and after a maintainer gives it an id: a row
        the file holds keeps exactly its stored fields (nulls included where stored), a row it does not hold yet gets
        only its non-null fields, and a second sync changes nothing."""
        from check_round_trip import compare
        for table, path in (('states', 'contributions/states/states.json'),
                            ('countries', 'contributions/countries/countries.json')):
            with self.subTest(table=table):
                columns = ['id', 'name', 'iso2', 'type', 'population']
                full = {'id': 1, 'name': 'Held', 'iso2': 'HE', 'type': None, 'population': None}
                given_id = {'id': 3, 'name': 'Given', 'iso2': 'GI'}   # contributed earlier, id added by a maintainer
                contributed = {'name': 'New', 'iso2': 'NE'}
                Path(path).parent.mkdir(parents=True, exist_ok=True)
                before = [full, given_id, contributed]
                Path(path).write_text(json.dumps(before, indent=2) + '\n')
                rows = [full, dict(given_id, type=None, population=None), dict(contributed, id=2, type=None, population=None)]
                answers = {'SHOW COLUMNS': [{'Field': c} for c in columns], f'FROM {table}': rows}
                state = {}

                def execute(query, params=None, answers=answers, state=state):
                    """Remember which rows the next fetchall returns."""
                    state['rows'] = answers[next(k for k in answers if k in query)]

                self.sync.cursor.execute.side_effect = execute
                self.sync.cursor.fetchall.side_effect = lambda state=state: state['rows']
                with contextlib.redirect_stdout(io.StringIO()):
                    getattr(self.sync, f'sync_{table}')()
                after = json.loads(Path(path).read_text())
                self.assertEqual(after, [full, given_id, {'id': 2, **contributed}])
                self.assertEqual(compare(path, before, after), [])
                with contextlib.redirect_stdout(io.StringIO()):
                    getattr(self.sync, f'sync_{table}')()
                self.assertEqual(json.loads(Path(path).read_text()), after)


if __name__ == '__main__':
    unittest.main()
