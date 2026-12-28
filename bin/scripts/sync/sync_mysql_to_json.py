#!/usr/bin/env python3
"""
MySQL to JSON Sync Script - Bidirectional Bridge for Local Development

This script syncs data from MySQL database back to contribution JSON files.
It exports ALL columns from MySQL with no exclusions, creating an exact mirror
of the database state in the contributions/ directory.

Features:
    - Exports database schema to bin/db/schema.sql
    - Syncs all tables to contributions/ directory
    - Dynamic column detection (exports all columns from MySQL)
    - Preserves data types (timestamps, JSON, decimals, etc.)

Usage:
    python3 bin/scripts/sync/sync_mysql_to_json.py

Requirements:
    pip install mysql-connector-python
"""

import json
import os
import sys
import argparse
from typing import List, Dict, Any, Set
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from city_states import check_counties, check_references  # noqa: E402
import mysql.connector
from collections import OrderedDict
from decimal import Decimal


class MySQLToJSONSync:
    """Sync MySQL database to JSON contribution files with dynamic schema detection"""

    def __init__(self, host='localhost', user='root', password='', database='world'):
        """Initialize database connection"""
        try:
            self.conn = mysql.connector.connect(
                host=host,
                user=user,
                password=password,
                database=database,
                charset='utf8mb4',
                use_unicode=True
            )
            self.cursor = self.conn.cursor(dictionary=True)
            print(f"✓ Connected to MySQL database '{database}'")
        except mysql.connector.Error as e:
            print(f"❌ MySQL connection failed: {e}")
            sys.exit(1)

    def get_table_columns(self, table_name: str) -> List[str]:
        """Dynamically detect all columns in a table"""
        self.cursor.execute(f"SHOW COLUMNS FROM {table_name}")
        columns = [row['Field'] for row in self.cursor.fetchall()]
        print(f"  📋 Detected {len(columns)} columns in '{table_name}': {', '.join(columns)}")
        return columns

    def get_excluded_columns(self) -> Set[str]:
        """Columns to exclude from JSON export (internal database fields)"""
        # Export all columns from MySQL to contributions JSON files for exact mirroring
        return set()

    def process_row(self, row: Dict[str, Any], columns: List[str], excluded: Set[str]) -> OrderedDict:
        """Process a database row into JSON-friendly format"""
        from datetime import datetime, date

        result = OrderedDict()

        for col in columns:
            if col in excluded:
                continue

            value = row.get(col)

            # Handle NULL values
            if value is None:
                result[col] = None
                continue

            # Handle datetime fields
            # Convert to ISO 8601 format: "2019-10-05T23:18:06" (without microseconds)
            if isinstance(value, (datetime, date)):
                if isinstance(value, datetime):
                    # Remove microseconds and format as ISO 8601
                    result[col] = value.replace(microsecond=0).isoformat()
                else:
                    result[col] = value.isoformat()
            # Handle JSON text fields (timezones, translations)
            elif col in ['timezones', 'translations'] and isinstance(value, str):
                try:
                    result[col] = json.loads(value)
                except json.JSONDecodeError:
                    result[col] = value
            # Convert Decimal to fixed-point text for coordinates: str() writes an exact zero, Decimal('0E-8'), as '0E-8'
            elif col in ['latitude', 'longitude']:
                result[col] = format(value, 'f') if isinstance(value, Decimal) else str(value)
            # Convert integer fields
            elif col == 'id' or col.endswith('_id') or col in ['level', 'population', 'gdp']:
                result[col] = int(value) if value is not None else None
            else:
                result[col] = value

        return result

    @staticmethod
    def held_rows(path: str) -> Dict[Any, Dict[str, Any]]:
        """The rows a contribution file already holds, by id; empty when the file does not exist yet."""
        if not os.path.exists(path):
            return {}
        with open(path, encoding='utf-8') as f:
            return {r['id']: r for r in json.load(f) if r.get('id') is not None}

    @staticmethod
    def row_columns(row: Dict[str, Any], columns: List[str], held: Dict[Any, Dict[str, Any]]) -> List[str]:
        """For a row the file holds, its stored fields in their stored order plus any column that has gained a value;
        for a row it does not hold yet (such as a contributed one without an id), only the non-null columns. Either way
        a row comes back as it was written, plus its new id, and a second sync changes nothing (as sync_cities does)."""
        old = held.get(row.get('id'))
        fields = [c for c in old if c in columns] if old else []
        return fields + [c for c in columns if c not in fields and row.get(c) is not None]

    def sync_countries(self):
        """Sync countries table to contributions/countries/countries.json"""
        print("\n📦 Syncing countries...")

        columns = self.get_table_columns('countries')
        excluded = self.get_excluded_columns()

        self.cursor.execute("SELECT * FROM countries ORDER BY id")
        rows = self.cursor.fetchall()

        output_file = os.path.join('contributions', 'countries', 'countries.json')
        held = self.held_rows(output_file)
        countries = []
        for row in rows:
            countries.append(self.process_row(row, self.row_columns(row, columns, held), excluded))

        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(countries, f, ensure_ascii=False, indent=2)

        print(f"  ✓ Synced {len(countries)} countries to {output_file}")
        return len(countries)

    def sync_states(self):
        """Sync states table to contributions/states/states.json"""
        print("\n📦 Syncing states...")

        columns = self.get_table_columns('states')
        excluded = self.get_excluded_columns()

        self.cursor.execute("SELECT * FROM states ORDER BY id")
        rows = self.cursor.fetchall()

        output_file = os.path.join('contributions', 'states', 'states.json')
        held = self.held_rows(output_file)
        states = []
        for row in rows:
            states.append(self.process_row(row, self.row_columns(row, columns, held), excluded))

        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(states, f, ensure_ascii=False, indent=2)

        print(f"  ✓ Synced {len(states)} states to {output_file}")
        return len(states)

    def country_files(self, table):
        """Resolve each output code once so country reads can use the country_id index."""
        if table not in ('cities', 'counties', 'postcodes'):
            raise ValueError(f'Unknown country table: {table}')
        self.cursor.execute(f"SELECT DISTINCT country_code, country_id FROM {table} ORDER BY country_code")
        files = {}
        for row in self.cursor.fetchall():
            code = row['country_code']
            if not isinstance(code, str) or len(code) != 2 or not code.isascii() or not code.isalpha() or not code.isupper():
                raise ValueError(f'Invalid {table} country code: {code!r}')
            if code in files or row['country_id'] is None:
                raise ValueError(f'{table}: expected one country_id for {code}')
            files[code] = row['country_id']
        return files

    def sync_cities(self):
        """Sync cities table to contributions/cities/<COUNTRY_CODE>.json files"""
        print("\n📦 Syncing cities...")

        columns = self.get_table_columns('cities')
        excluded = self.get_excluded_columns()

        # Get all unique country codes
        country_codes = self.country_files('cities')

        total_cities = 0
        cities_dir = os.path.join('contributions', 'cities')

        # Ensure cities directory exists
        os.makedirs(cities_dir, exist_ok=True)

        # Build every country's file first, check all of it, and only then write: a bad pair leaves the files untouched
        outputs = []
        for country_code, country_id in country_codes.items():
            # Fetch all cities for this country
            query = f"SELECT * FROM cities WHERE country_id = %s AND country_code = %s ORDER BY id"
            self.cursor.execute(query, (country_id, country_code))
            rows = self.cursor.fetchall()

            output_file = os.path.join(cities_dir, f'{country_code}.json')
            existing = {}
            original_text = ''
            if os.path.exists(output_file):
                with open(output_file, encoding='utf-8') as f:
                    original_text = f.read()
                existing = {r['id']: r for r in json.loads(original_text) if r.get('id') is not None}
            cities = []
            for row in rows:
                # Preserve contribution field order and omitted null fields on round trips. A row the file does not
                # hold yet (such as a contributed city without an id) gets only its non-null fields, so it comes back
                # as it was written plus its new id.
                old = existing.get(row['id'])
                fields = [c for c in old if c in columns] if old else []
                fields += [c for c in columns if c not in fields and row[c] is not None]
                fields += [c for c in ('state_id', 'state_code') if c in columns and c not in fields]   # required, even when null (v5)
                city = self.process_row(row, fields, excluded)
                if city.get('county_id') is None:
                    city.pop('county_id', None)
                cities.append(city)
            outputs.append((country_code, output_file, original_text, cities))

        self.cursor.execute("SELECT id, iso2 FROM countries")
        countries = self.cursor.fetchall()
        self.cursor.execute("SELECT id, country_id, country_code, iso2 FROM states")
        states = self.cursor.fetchall()
        errors = check_references(countries, states, [c for *_, cities in outputs for c in cities])
        if errors:
            raise ValueError(f"{len(errors)} reference problems; no city file was written: " + '; '.join(errors[:20]))

        for country_code, output_file, original_text, cities in outputs:
            # Save to country-specific JSON file
            with open(output_file, 'w', encoding='utf-8') as f:
                json.dump(cities, f, ensure_ascii=False, indent=2)
                if original_text.endswith('\n'):
                    f.write('\n')

            print(f"  ✓ {country_code}: {len(cities):,} cities → {output_file}")
            total_cities += len(cities)

        print(f"\n  ✓ Total: {total_cities:,} cities synced to {len(country_codes)} files")
        return total_cities

    def sync_regions(self):
        """Sync regions table (if you need it in contributions)"""
        print("\n📦 Syncing regions...")

        columns = self.get_table_columns('regions')
        excluded = self.get_excluded_columns()

        self.cursor.execute("SELECT * FROM regions ORDER BY id")
        rows = self.cursor.fetchall()

        regions = []
        for row in rows:
            regions.append(self.process_row(row, columns, excluded))

        # Create regions directory if it doesn't exist
        regions_dir = os.path.join('contributions', 'regions')
        os.makedirs(regions_dir, exist_ok=True)

        output_file = os.path.join(regions_dir, 'regions.json')
        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(regions, f, ensure_ascii=False, indent=2)

        print(f"  ✓ Synced {len(regions)} regions to {output_file}")
        return len(regions)

    def sync_subregions(self):
        """Sync subregions table (if you need it in contributions)"""
        print("\n📦 Syncing subregions...")

        columns = self.get_table_columns('subregions')
        excluded = self.get_excluded_columns()

        self.cursor.execute("SELECT * FROM subregions ORDER BY id")
        rows = self.cursor.fetchall()

        subregions = []
        for row in rows:
            subregions.append(self.process_row(row, columns, excluded))

        # Create subregions directory if it doesn't exist
        subregions_dir = os.path.join('contributions', 'subregions')
        os.makedirs(subregions_dir, exist_ok=True)

        output_file = os.path.join(subregions_dir, 'subregions.json')
        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(subregions, f, ensure_ascii=False, indent=2)

        print(f"  ✓ Synced {len(subregions)} subregions to {output_file}")
        return len(subregions)

    def sync_counties(self):
        """Sync counties to contributions/counties/<COUNTRY_CODE>.json files (issue #1303). A county of several regions
        gets its states list from county_states (v5); every file is checked before any is written."""
        print("\n📦 Syncing counties...")

        # Skip gracefully if the counties table doesn't exist (migration not run)
        self.cursor.execute("SHOW TABLES LIKE 'counties'")
        if not self.cursor.fetchone():
            print("  ⚠ Table 'counties' does not exist — skipping")
            return 0

        columns = self.get_table_columns('counties')
        excluded = self.get_excluded_columns()

        # One file per country (mirrors the cities/ pattern)
        country_codes = self.country_files('counties')

        if not country_codes:
            print("  ⚠ No counties in database — skipping file writes")
            return 0

        self.cursor.execute("SELECT id, iso2 FROM countries")
        countries = self.cursor.fetchall()
        self.cursor.execute("SELECT id, country_id, country_code, iso2 FROM states")
        states = self.cursor.fetchall()
        code_of = {s['id']: s['iso2'] for s in states}
        regions = {}
        self.cursor.execute("SHOW TABLES LIKE 'county_states'")
        if self.cursor.fetchone():
            self.cursor.execute("SELECT county_id, state_id FROM county_states ORDER BY county_id, state_id")
            for r in self.cursor.fetchall():
                regions.setdefault(int(r['county_id']), []).append(int(r['state_id']))

        counties_dir = os.path.join('contributions', 'counties')
        outputs = []
        for country_code, country_id in country_codes.items():
            self.cursor.execute(
                "SELECT * FROM counties WHERE country_id = %s AND country_code = %s ORDER BY id",
                (country_id, country_code)
            )
            rows = self.cursor.fetchall()

            output_file = os.path.join(counties_dir, f'{country_code}.json')
            # Keep existing field order, omitted nullable fields, and trailing newline. Rows are matched by id: a region
            # and its city may share a name and a state (Köln). Only a row written without an id is matched by those.
            original_text = ''
            existing = {}
            if os.path.exists(output_file):
                with open(output_file, encoding='utf-8') as f:
                    original_text = f.read()
                existing = {
                    r['id'] if r.get('id') is not None else (r['name'], r['state_id']): r for r in json.loads(original_text)
                }
            records = []
            for row in rows:
                old = existing.get(row['id']) or existing.get((row['name'], row['state_id']))
                fields = ['id'] + [c for c in (old or row) if c != 'id' and c not in excluded]
                if old:
                    fields += [c for c in columns if c not in fields and c not in excluded and row[c] is not None]
                # Preserve source-only fields; database columns still take precedence.
                record = self.process_row({**(old or {}), **row}, fields, excluded)
                # states always comes from county_states, never from the old file
                record.pop('states', None)
                listed = [{'state_id': sid, 'state_code': code_of.get(sid)} for sid in sorted(regions.get(int(row['id']), []))]
                if listed:
                    items = list(record.items())
                    at = next((i + 1 for i, (k, _) in enumerate(items) if k == 'state_code'), len(items))
                    record = OrderedDict(items[:at] + [('states', listed)] + items[at:])
                records.append(record)
            outputs.append((country_code, output_file, original_text, records))

        self.cursor.execute("SELECT id, name, country_id, country_code, state_id, county_id FROM cities WHERE county_id IS NOT NULL")
        linked = self.cursor.fetchall()
        errors = check_counties(countries, states, [r for *_, records in outputs for r in records], linked)
        if errors:
            raise ValueError(f"{len(errors)} county problems; no county file was written: " + '; '.join(errors[:20]))

        os.makedirs(counties_dir, exist_ok=True)
        total = 0
        for country_code, output_file, original_text, records in outputs:
            with open(output_file, 'w', encoding='utf-8') as f:
                json.dump(records, f, ensure_ascii=False, indent=2)
                if original_text.endswith('\n'):
                    f.write('\n')

            print(f"  ✓ {country_code}: {len(records):,} counties → {output_file}")
            total += len(records)

        print(f"\n  ✓ Total: {total:,} counties synced to {len(country_codes)} files")
        return total

    def sync_postcodes(self):
        """Sync postcodes table to contributions/postcodes/<COUNTRY_CODE>.json files (issue #1039)."""
        print("\n📦 Syncing postcodes...")

        # Skip gracefully if the postcodes table doesn't exist (migration not run)
        self.cursor.execute("SHOW TABLES LIKE 'postcodes'")
        if not self.cursor.fetchone():
            print("  ⚠ Table 'postcodes' does not exist — skipping")
            return 0

        columns = self.get_table_columns('postcodes')
        excluded = self.get_excluded_columns()

        # One file per country (mirrors the cities/ pattern)
        country_codes = self.country_files('postcodes')

        if not country_codes:
            print("  ⚠ No postcodes in database — skipping file writes")
            return 0

        postcodes_dir = os.path.join('contributions', 'postcodes')
        os.makedirs(postcodes_dir, exist_ok=True)

        total = 0
        for country_code, country_id in country_codes.items():
            self.cursor.execute(
                "SELECT * FROM postcodes WHERE country_id = %s AND country_code = %s ORDER BY id",
                (country_id, country_code)
            )
            rows = self.cursor.fetchall()

            records = [self.process_row(row, columns, excluded) for row in rows]

            output_file = os.path.join(postcodes_dir, f'{country_code}.json')
            with open(output_file, 'w', encoding='utf-8') as f:
                json.dump(records, f, ensure_ascii=False, indent=2)

            print(f"  ✓ {country_code}: {len(records):,} postcodes → {output_file}")
            total += len(records)

        print(f"\n  ✓ Total: {total:,} postcodes synced to {len(country_codes)} files")
        return total

    def export_schema(self):
        """Export MySQL schema to bin/db/schema.sql using mysqldump"""
        import subprocess
        print("\n📋 Exporting database schema...")

        schema_file = os.path.join('bin', 'db', 'schema.sql')

        # Ensure directory exists
        os.makedirs(os.path.dirname(schema_file), exist_ok=True)

        # Get connection info
        host = self.conn.server_host
        user = self.conn.user
        database = self.conn.database

        # Tables to export (in correct order respecting foreign keys).
        # postcodes is included only if it exists, since older databases may not have run the migration.
        tables = ['regions', 'subregions', 'countries', 'states']
        self.cursor.execute("SHOW TABLES LIKE 'counties'")
        if self.cursor.fetchone():
            tables.append('counties')
        self.cursor.execute("SHOW TABLES LIKE 'county_states'")
        if self.cursor.fetchone():
            tables.append('county_states')   # v5: counties of several regions
        tables.append('cities')
        self.cursor.execute("SHOW TABLES LIKE 'postcodes'")
        if self.cursor.fetchone():
            tables.append('postcodes')

        # Build mysqldump command
        # --no-data: only schema, no data
        # --skip-add-drop-table: we'll add our own DROP statements
        # --single-transaction: consistent snapshot
        cmd = [
            'mysqldump',
            f'--host={host}',
            f'--user={user}',
            '--no-data',
            '--single-transaction',
            '--skip-add-drop-table',
            database
        ]

        # Add specific tables to export
        cmd.extend(tables)

        # Add password if set
        password = self.conn._password
        if password:
            cmd.append(f'--password={password}')

        try:
            # Run mysqldump
            result = subprocess.run(cmd, capture_output=True, text=True, check=True)
            schema_content = result.stdout

            # Add custom header and DROP statements
            header = [
                "-- " + "=" * 77,
                "-- Database Schema Initialization for World Database",
                "-- " + "=" * 77,
                "-- This file creates all tables with proper structure and relationships.",
                "-- It should be run BEFORE importing data from JSON files.",
                "--",
                "-- Usage:",
                "--   mysql -uroot -p world < bin/db/schema.sql",
                "--",
                "-- Auto-generated by: bin/scripts/sync/sync_mysql_to_json.py (using mysqldump)",
                "-- " + "=" * 77,
                "",
                "SET FOREIGN_KEY_CHECKS=0;",
                "",
                "-- Drop existing tables in reverse dependency order"
            ]

            # Add DROP statements
            for table in reversed(tables):
                header.append(f"DROP TABLE IF EXISTS `{table}`;")

            header.append("")

            # Combine header with schema
            final_content = '\n'.join(header) + '\n' + schema_content

            # Add footer
            final_content += "\nSET FOREIGN_KEY_CHECKS=1;\n"

            # Write to file
            with open(schema_file, 'w', encoding='utf-8') as f:
                f.write(final_content)

            print(f"  ✓ Schema exported to {schema_file}")
            print(f"  📊 {len(tables)} tables: {', '.join(tables)}")

            return schema_file

        except subprocess.CalledProcessError as e:
            print(f"  ❌ mysqldump failed: {e}")
            print(f"  stderr: {e.stderr}")
            raise
        except FileNotFoundError:
            print("  ❌ mysqldump command not found. Please install MySQL client tools.")
            raise

    def close(self):
        """Close database connection"""
        self.cursor.close()
        self.conn.close()


def main():
    """Main execution"""
    parser = argparse.ArgumentParser(
        description="Sync MySQL database to JSON contribution files"
    )
    parser.add_argument('--host', default='localhost', help='MySQL host')
    parser.add_argument('--user', default='root', help='MySQL user')
    parser.add_argument('--password', default='', help='MySQL password')
    parser.add_argument('--database', default='world', help='MySQL database')

    args = parser.parse_args()

    print("🔄 MySQL → JSON Sync (Dynamic Schema Detection)\n")
    print("=" * 60)

    # Change to project root directory
    script_dir = os.path.dirname(os.path.abspath(__file__))
    # Go up 3 levels: sync/ -> scripts/ -> bin/ -> project_root
    project_root = os.path.dirname(os.path.dirname(os.path.dirname(script_dir)))
    os.chdir(project_root)

    # Initialize sync
    syncer = MySQLToJSONSync(
        host=args.host,
        user=args.user,
        password=args.password,
        database=args.database
    )

    try:
        # Export schema first
        schema_file = syncer.export_schema()

        # Sync all tables (in order respecting foreign keys)
        regions_count = syncer.sync_regions()
        subregions_count = syncer.sync_subregions()
        countries_count = syncer.sync_countries()
        states_count = syncer.sync_states()
        counties_count = syncer.sync_counties()
        cities_count = syncer.sync_cities()
        postcodes_count = syncer.sync_postcodes()

        print("\n" + "=" * 60)
        print("✅ Sync complete!")
        print(f"   📋 Schema: {schema_file}")
        print(f"   📍 Regions: {regions_count}")
        print(f"   📍 Subregions: {subregions_count}")
        print(f"   📍 Countries: {countries_count}")
        print(f"   📍 States: {states_count}")
        print(f"   📍 Counties: {counties_count:,}")
        print(f"   📍 Cities: {cities_count:,}")
        print(f"   📍 Postcodes: {postcodes_count:,}")
        print("\n💡 Next steps:")
        print("   1. Review changes: git diff")
        print("   2. Commit: git add . && git commit -m 'sync: update from MySQL'")

    except Exception as e:
        print(f"\n❌ Sync failed: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
    finally:
        syncer.close()


if __name__ == '__main__':
    main()
