"""Regression tests for county import safety and contribution round trips."""

import contextlib
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch

import mysql.connector
import import_json_to_mysql as importer_module
from import_json_to_mysql import JSONToMySQLImporter
from sync_mysql_to_json import MySQLToJSONSync


class CountySyncTests(unittest.TestCase):
    """Exercise production import/sync methods without changing a database."""

    def setUp(self):
        """Create isolated contribution files and a read-only database stub."""
        self.previous = Path.cwd()
        self.temp = tempfile.TemporaryDirectory()
        os.chdir(self.temp.name)
        self.addCleanup(self.temp.cleanup)
        self.addCleanup(os.chdir, self.previous)
        self.file = Path('contributions/counties/US.json')
        self.file.parent.mkdir(parents=True)
        self.county = dict(id=1, name='Acadia', state_id=1457, state_code='LA',
                           country_id=233, country_code='US', latitude='30.00000000',
                           longitude='-92.00000000')
        self.file.write_text(json.dumps([self.county]))
        # the county preflight checks counties and city links against these (v5)
        self.countries, self.states = [{'id': 233, 'iso2': 'US'}], [{'id': 1457, 'country_id': 233, 'country_code': 'US', 'iso2': 'LA'}]
        for path, rows in {'countries/countries.json': self.countries, 'states/states.json': self.states, 'cities/US.json': []}.items():
            Path('contributions', path).parent.mkdir(parents=True, exist_ok=True)
            Path('contributions', path).write_text(json.dumps(rows))
        self.importer = JSONToMySQLImporter.__new__(JSONToMySQLImporter)
        self.importer.cursor = Mock()
        self.importer.cursor.fetchone.return_value = {'table': 'counties'}
        self.importer.conn = Mock()
        self.importer.get_table_columns = Mock(return_value={key: '' for key in self.county})
        self.importer.detect_new_columns = Mock(return_value={})
        self.importer._batch_insert_records = Mock(return_value=1)
        self.output = contextlib.redirect_stdout(io.StringIO())
        self.output.__enter__()
        self.addCleanup(self.output.__exit__, None, None, None)

    def assert_main_stops_before_reset(self):
        """Run CLI orchestration and assert no reset or import occurs."""
        with patch.object(importer_module, 'JSONToMySQLImporter', return_value=self.importer), \
             patch.object(importer_module, '__file__', str(Path.cwd() / 'bin/scripts/sync/import_json_to_mysql.py')), \
             patch('sys.argv', ['import_json_to_mysql.py']), \
             patch.object(self.importer, 'reset_tables') as reset, \
             contextlib.redirect_stderr(io.StringIO()):
            with self.assertRaises(SystemExit) as failure:
                importer_module.main()
            self.assertEqual(failure.exception.code, 1)
            reset.assert_not_called()
            self.importer._batch_insert_records.assert_not_called()
            self.assertFalse(any('TRUNCATE' in call.args[0] for call in self.importer.cursor.execute.call_args_list))

    def test_malformed_file_stops_full_import_before_reset(self):
        """A later malformed file must not erase a previously imported snapshot."""
        Path('contributions/counties/ZZ.json').write_text('{')
        self.assert_main_stops_before_reset()

    def test_non_array_file_stops_full_import_before_reset(self):
        """A JSON object is not a valid county dataset."""
        Path('contributions/counties/ZZ.json').write_text('{}')
        self.assert_main_stops_before_reset()

    def test_unreadable_file_stops_full_import_before_reset(self):
        """A read failure is fatal, even with another valid file present."""
        real_open = open

        def unreadable(file, *args, **kwargs):
            """Simulate a permission failure independently of the test user's UID."""
            if str(file).endswith('US.json'):
                raise PermissionError('Unreadable county fixture')
            return real_open(file, *args, **kwargs)

        with patch('builtins.open', side_effect=unreadable):
            self.assert_main_stops_before_reset()

    def test_unreadable_directory_is_not_treated_as_absent(self):
        """Directory permission errors must stop the full import too."""
        real_stat = os.stat

        def unreadable(path, *args, **kwargs):
            """Simulate an inaccessible county directory without relying on chmod."""
            if str(path) == 'contributions/counties':
                raise PermissionError('Unreadable county directory')
            return real_stat(path, *args, **kwargs)

        with patch('os.stat', side_effect=unreadable):
            self.assert_main_stops_before_reset()

    def test_direct_import_preflights_every_file_before_truncate(self):
        """Calling the county importer directly must also protect stored data."""
        Path('contributions/counties/ZZ.json').write_text('{')
        with self.assertRaises(ValueError):
            self.importer.import_counties()
        self.assertFalse(any('TRUNCATE' in call.args[0] for call in self.importer.cursor.execute.call_args_list))

    def test_missing_directory_or_table_is_optional(self):
        """Absent optional sources remain supported."""
        self.file.unlink()
        self.file.parent.rmdir()
        self.assertEqual(self.importer.import_counties(), 0)
        self.file.parent.mkdir()
        self.file.write_text('{')
        self.importer.cursor.fetchone.return_value = None
        self.assertEqual(self.importer.import_counties(), 0)

    def test_table_check_error_is_not_an_absent_table(self):
        """Database errors must propagate rather than silently omit counties."""
        self.importer.cursor.execute.side_effect = mysql.connector.Error('Unavailable connection')
        with self.assertRaises(mysql.connector.Error):
            self.importer.import_counties()

    def test_import_sync_round_trip_preserves_non_database_fields(self):
        """Relationship names survive while database-backed values can change."""
        source = dict(self.county, state_name='Louisiana', country_name='United States')
        self.file.write_text(json.dumps([source], indent=2) + '\n')
        stored = []

        def insert(table, records, columns):
            """Retain only the columns the importer sends to MySQL."""
            stored.extend({key: record[key] for key in columns} for record in records)
            return len(records)

        self.importer._batch_insert_records.side_effect = insert
        self.assertEqual(self.importer.import_counties(), 1)
        self.assertNotIn('state_name', stored[0])
        stored[0]['latitude'] = '31.00000000'
        for field in ('created_at', 'updated_at'):
            if field in source:
                from datetime import datetime
                stored[0][field] = datetime.fromisoformat(source[field])
        if 'flag' in source:
            stored[0]['flag'] = 1
        syncer = MySQLToJSONSync.__new__(MySQLToJSONSync)
        syncer.cursor = Mock()
        answers = {'DISTINCT': [{'country_code': 'US', 'country_id': 233}], 'FROM countries': self.countries, 'FROM states': self.states,
                   'FROM cities': [], 'FROM counties WHERE': stored}
        last = {}
        syncer.cursor.execute.side_effect = lambda sql, *a: last.update(sql=sql)
        syncer.cursor.fetchone.side_effect = lambda: None if 'county_states' in last['sql'] else {'table': 'counties'}
        syncer.cursor.fetchall.side_effect = lambda: next(v for k, v in answers.items() if k in last['sql'])
        syncer.get_table_columns = Mock(return_value=list(self.county))
        self.assertEqual(syncer.sync_counties(), 1)
        self.assertEqual(json.loads(self.file.read_text()), [dict(source, latitude='31.00000000')])
        self.assertTrue(self.file.read_text().endswith('\n'))


    def test_counties_of_one_name_keep_their_own_fields(self):
        """A region, a district and a new row without an id may share a name and a state; each comes back as it was written."""
        region = dict(self.county, type='region')
        district = dict(self.county, id=2, type='district', population=1000, population_year=2025)
        new = {k: v for k, v in self.county.items() if k != 'id'} | {'native': None}
        self.file.write_text(json.dumps([region, district, new]))
        columns = [*self.county, 'type', 'native', 'population', 'population_year']
        stored = [{c: r.get(c) for c in columns} for r in (region, district, dict(new, id=3))]
        syncer = MySQLToJSONSync.__new__(MySQLToJSONSync)
        syncer.cursor, last = Mock(), {}
        answers = {'DISTINCT': [{'country_code': 'US', 'country_id': 233}], 'FROM countries': self.countries, 'FROM states': self.states,
                   'FROM cities': [], 'FROM counties WHERE': stored}
        syncer.cursor.execute.side_effect = lambda sql, *a: last.update(sql=sql)
        syncer.cursor.fetchone.side_effect = lambda: None if 'county_states' in last['sql'] else {'table': 'counties'}
        syncer.cursor.fetchall.side_effect = lambda: next(v for k, v in answers.items() if k in last['sql'])
        syncer.get_table_columns = Mock(return_value=columns)
        self.assertEqual(syncer.sync_counties(), 3)
        self.assertEqual(json.loads(self.file.read_text()), [region, district, dict(new, id=3)])

    def test_source_dates_survive_import_and_sync(self):
        """Importer passes source dates; sync serializes MySQL datetime values without losing flag."""
        self.county.update(created_at='2019-01-25T06:12:21', updated_at='2026-10-08T10:17:06', flag=1)
        self.importer.get_table_columns.return_value = {key: '' for key in self.county}
        self.test_import_sync_round_trip_preserves_non_database_fields()

    def test_missing_dates_keep_existing_default(self):
        """A new county without dates still receives the existing importer timestamp default."""
        from datetime import datetime
        with patch.object(importer_module, 'datetime') as clock:
            clock.now.return_value = datetime(2026, 11, 14, 12, 0, 0)
            for field in ('created_at', 'updated_at'):
                self.assertEqual(self.importer.prepare_value(None, field), '2026-11-14 12:00:00')
                self.assertEqual(self.importer.prepare_value('2019-01-25T06:12:21', field), '2019-01-25T06:12:21')

    def test_parent_restoration_preserves_source_updated_at(self):
        """The second pass links parents without triggering the ON UPDATE timestamp."""
        self.county.update(parent_id=2)
        self.importer.import_counties([self.county])
        self.importer.cursor.executemany.assert_any_call(
            'UPDATE counties SET parent_id = %s, updated_at = updated_at WHERE id = %s', [(2, 1)])

if __name__ == '__main__':
    unittest.main()
