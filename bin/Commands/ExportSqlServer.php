<?php

namespace bin\Commands;

use bin\Support\Config;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\Filesystem\Filesystem;
use Symfony\Component\Filesystem\Exception\IOExceptionInterface;

class ExportSqlServer extends Command
{
    protected static $defaultName = 'export:sql-server';
    protected static $defaultDescription = 'Export data to SQL Server format';

    private const TABLES = ['regions', 'subregions', 'countries', 'states', 'counties', 'county_states', 'cities', 'postcodes'];
    private Filesystem $filesystem;

    public function __construct()
    {
        parent::__construct(self::$defaultName);
        $this->filesystem = new Filesystem();
    }

    protected function configure(): void
    {
        $this->setHelp('This command exports the database to SQL Server format');
    }

    private function generateTableSchema(string $table): string
    {
        $schemas = [
            'regions' => "
            IF OBJECT_ID('world.regions', 'U') IS NOT NULL DROP TABLE world.regions;
            CREATE TABLE world.regions (
                id INT IDENTITY(1,1) PRIMARY KEY,
                name NVARCHAR(100) NOT NULL,
                translations NVARCHAR(MAX),
                created_at DATETIME2 NULL,
                updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
                flag BIT NOT NULL DEFAULT 1,
                wikiDataId NVARCHAR(255) NULL
            );",
            'subregions' => "
            IF OBJECT_ID('world.subregions', 'U') IS NOT NULL DROP TABLE world.subregions;
            CREATE TABLE world.subregions (
                id INT IDENTITY(1,1) PRIMARY KEY,
                name NVARCHAR(100) NOT NULL,
                translations NVARCHAR(MAX),
                region_id INT NOT NULL,
                created_at DATETIME2 NULL,
                updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
                flag BIT NOT NULL DEFAULT 1,
                wikiDataId NVARCHAR(255) NULL,
                CONSTRAINT FK_subregions_regions FOREIGN KEY (region_id) REFERENCES world.regions(id)
            );",
            'countries' => "
            IF OBJECT_ID('world.countries', 'U') IS NOT NULL DROP TABLE world.countries;
            CREATE TABLE world.countries (
                id INT IDENTITY(1,1) PRIMARY KEY,
                name NVARCHAR(100) NOT NULL,
                iso3 NCHAR(3) NULL,
                numeric_code NCHAR(3) NULL,
                iso2 NCHAR(2) NULL,
                phonecode NVARCHAR(255) NULL,
                capital NVARCHAR(255) NULL,
                currency NVARCHAR(255) NULL,
                currency_name NVARCHAR(255) NULL,
                currency_symbol NVARCHAR(255) NULL,
                tld NVARCHAR(255) NULL,
                native NVARCHAR(255) NULL,
                region NVARCHAR(255) NULL,
                region_id INT NULL,
                subregion NVARCHAR(255) NULL,
                subregion_id INT NULL,
                nationality NVARCHAR(255) NULL,
                area_sq_km BIGINT NULL,
                postal_code_format NVARCHAR(255) NULL,
                postal_code_regex NVARCHAR(255) NULL,
                timezones NVARCHAR(MAX),
                translations NVARCHAR(MAX),
                latitude DECIMAL(10,8) NULL,
                longitude DECIMAL(11,8) NULL,
                emoji NVARCHAR(191) NULL,
                emojiU NVARCHAR(191) NULL,
                population BIGINT NULL,
                gdp BIGINT NULL,
                created_at DATETIME2 NULL,
                updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
                flag BIT NOT NULL DEFAULT 1,
                wikiDataId NVARCHAR(255) NULL,
                CONSTRAINT FK_countries_regions FOREIGN KEY (region_id) REFERENCES world.regions(id),
                CONSTRAINT FK_countries_subregions FOREIGN KEY (subregion_id) REFERENCES world.subregions(id)
            );",
            'states' => "
            IF OBJECT_ID('world.states', 'U') IS NOT NULL DROP TABLE world.states;
            CREATE TABLE world.states (
                id INT IDENTITY(1,1) PRIMARY KEY,
                name NVARCHAR(255) NOT NULL,
                country_id INT NOT NULL,
                country_code NCHAR(2) NOT NULL,
                fips_code NVARCHAR(255) NULL,
                iso2 NVARCHAR(255) NULL,
                iso3166_2 NVARCHAR(10) NULL,
                type NVARCHAR(191) NULL,
                type_local NVARCHAR(191) NULL,
                level INT NULL,
                parent_id INT NULL,
                native NVARCHAR(255) NULL,
                latitude DECIMAL(10,8) NULL,
                longitude DECIMAL(11,8) NULL,
                timezone NVARCHAR(255) NULL,
                translations NVARCHAR(MAX),
                created_at DATETIME2 NULL,
                updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
                flag BIT NOT NULL DEFAULT 1,
                wikiDataId NVARCHAR(255) NULL,
                population NVARCHAR(255) NULL,
                population_year SMALLINT NULL,
                CONSTRAINT FK_states_countries FOREIGN KEY (country_id) REFERENCES world.countries(id)
            );",
            'counties' => "
            IF OBJECT_ID('world.counties', 'U') IS NOT NULL DROP TABLE world.counties;
            CREATE TABLE world.counties (
                id INT IDENTITY(1,1) PRIMARY KEY,
                name NVARCHAR(255) NOT NULL,
                state_id INT NULL,
                state_code NVARCHAR(255) NULL,
                country_id INT NOT NULL,
                country_code NCHAR(2) NOT NULL,
                type NVARCHAR(191) NULL,
                type_local NVARCHAR(191) NULL,
                level INT NULL,
                parent_id INT NULL,
                latitude DECIMAL(10,8) NOT NULL,
                longitude DECIMAL(11,8) NOT NULL,
                native NVARCHAR(255) NULL,
                population BIGINT NULL,
                population_year SMALLINT NULL,
                timezone NVARCHAR(255) NULL,
                translations NVARCHAR(MAX),
                created_at DATETIME2 NOT NULL DEFAULT '2014-01-01 12:01:01',
                updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
                flag BIT NOT NULL DEFAULT 1,
                wikiDataId NVARCHAR(255) NULL,
                -- SQL Server forbids cascading self-references (error 1785). Clear child links before deletion.
                CONSTRAINT FK_counties_parent FOREIGN KEY (parent_id) REFERENCES world.counties(id),
                CONSTRAINT FK_counties_states FOREIGN KEY (state_id) REFERENCES world.states(id),
                CONSTRAINT FK_counties_countries FOREIGN KEY (country_id) REFERENCES world.countries(id),
                CONSTRAINT CK_counties_state_pair CHECK ((state_id IS NULL AND state_code IS NULL) OR (state_id IS NOT NULL AND state_code IS NOT NULL))
            );",
            // v5: the regions of a county of several regions (its own state_id is NULL), one row per pair
            'county_states' => "
            IF OBJECT_ID('world.county_states', 'U') IS NOT NULL DROP TABLE world.county_states;
            CREATE TABLE world.county_states (
                county_id INT NOT NULL,
                state_id INT NOT NULL,
                CONSTRAINT PK_county_states PRIMARY KEY (county_id, state_id),
                CONSTRAINT FK_county_states_counties FOREIGN KEY (county_id) REFERENCES world.counties(id) ON DELETE CASCADE,
                CONSTRAINT FK_county_states_states FOREIGN KEY (state_id) REFERENCES world.states(id)
            );",
            'cities' => "
            IF OBJECT_ID('world.cities', 'U') IS NOT NULL DROP TABLE world.cities;
            CREATE TABLE world.cities (
                id INT IDENTITY(1,1) PRIMARY KEY,
                name NVARCHAR(255) NOT NULL,
                county_id INT NULL,
                state_id INT NULL,
                state_code NVARCHAR(255) NULL,
                country_id INT NOT NULL,
                country_code NCHAR(2) NOT NULL,
                type NVARCHAR(191) NULL,
                type_local NVARCHAR(191) NULL,
                level INT NULL,
                parent_id INT NULL,
                latitude DECIMAL(10,8) NOT NULL,
                longitude DECIMAL(11,8) NOT NULL,
                native NVARCHAR(255) NULL,
                population BIGINT NULL,
                population_year SMALLINT NULL,
                timezone NVARCHAR(255) NULL,
                translations NVARCHAR(MAX),
                created_at DATETIME2 NOT NULL DEFAULT '2014-01-01 12:01:01',
                updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
                flag BIT NOT NULL DEFAULT 1,
                wikiDataId NVARCHAR(255) NULL,
                CONSTRAINT FK_cities_counties FOREIGN KEY (county_id) REFERENCES world.counties(id) ON DELETE SET NULL,
                CONSTRAINT FK_cities_states FOREIGN KEY (state_id) REFERENCES world.states(id),
                CONSTRAINT FK_cities_countries FOREIGN KEY (country_id) REFERENCES world.countries(id),
                CONSTRAINT CK_cities_state_pair CHECK ((state_id IS NULL AND state_code IS NULL) OR (state_id IS NOT NULL AND state_code IS NOT NULL))
            );",
            'postcodes' => "
            IF OBJECT_ID('world.postcodes', 'U') IS NOT NULL DROP TABLE world.postcodes;
            CREATE TABLE world.postcodes (
                id INT IDENTITY(1,1) PRIMARY KEY,
                code NVARCHAR(20) NOT NULL,
                country_id INT NOT NULL,
                country_code NCHAR(2) NOT NULL,
                state_id INT NULL,
                state_code NVARCHAR(255) NULL,
                city_id INT NULL,
                locality_name NVARCHAR(255) NULL,
                type NVARCHAR(32) NULL,
                latitude DECIMAL(10,8) NULL,
                longitude DECIMAL(11,8) NULL,
                source NVARCHAR(64) NULL,
                wikiDataId NVARCHAR(255) NULL,
                created_at DATETIME2 NOT NULL DEFAULT '2014-01-01 12:01:01',
                updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
                flag BIT NOT NULL DEFAULT 1,
                CONSTRAINT FK_postcodes_countries FOREIGN KEY (country_id) REFERENCES world.countries(id),
                CONSTRAINT FK_postcodes_states FOREIGN KEY (state_id) REFERENCES world.states(id),
                CONSTRAINT FK_postcodes_cities FOREIGN KEY (city_id) REFERENCES world.cities(id)
            );"
        ];

        return $schemas[$table] ?? throw new \InvalidArgumentException("Unknown table: $table");
    }

    /**
     * Extract the ordered column names from a table's CREATE TABLE definition.
     *
     * Parsing the schema produced by generateTableSchema() keeps the insertable
     * column set automatically in sync with the schema. Each column is matched as
     * "<name> <SQL_TYPE> ...", which naturally excludes the CREATE TABLE,
     * IF OBJECT_ID and CONSTRAINT lines.
     *
     * @return string[] Column names in declaration order.
     */
    private function getTableColumns(string $table): array
    {
        $schema = $this->generateTableSchema($table);
        preg_match_all(
            '/^\s*(\w+)\s+(?:INT|BIGINT|SMALLINT|BIT|NVARCHAR|NCHAR|DECIMAL|DATETIME2)\b/mi',
            $schema,
            $matches
        );

        return $matches[1];
    }

    private function generateSqlServerInsert(string $tableName, array $data): string
    {
        if (empty($data)) {
            return '';
        }

        // Restrict INSERT columns to those declared in the table schema. Source
        // JSON carries denormalized convenience fields (e.g. country_name,
        // state_name) that have no matching column in CREATE TABLE and would
        // otherwise produce INSERT statements that fail on import (issue #1589).
        $tableColumns = $this->getTableColumns($tableName);
        $columns = array_values(array_intersect(array_keys($data[0]), $tableColumns));

        if (empty($columns)) {
            throw new \RuntimeException(
                "No columns for table '$tableName' match between the JSON source and the schema."
            );
        }

        $sql = '';

        // Chunk the data into groups of 900 (leaving some margin below the 1000 limit)
        foreach (array_chunk($data, 900) as $chunk) {
            $sql .= "INSERT INTO world.$tableName (" . implode(', ', $columns) . ") VALUES\n";

            $values = array_map(function ($row) use ($columns) {
                return "(" . implode(', ', array_map(function ($column) use ($row) {
                    $value = $row[$column] ?? null;
                    return match (true) {
                        is_string($value) => "N'" . str_replace("'", "''", $value) . "'",
                        is_array($value) => "N'" . str_replace("'", "''", json_encode($value)) . "'",
                        is_null($value) => 'NULL',
                        default => $value,
                    };
                }, $columns)) . ")";
            }, $chunk);

            $sql .= implode(",\n", $values) . ";\n\n";
        }

        return $sql;
    }

    /** One {county_id, state_id} row per listed region of each county in counties.json (none when it is absent). */
    private function countyStateRows(string $countiesFile): array
    {
        if (!$this->filesystem->exists($countiesFile)) {
            return [];
        }
        $counties = json_decode(file_get_contents($countiesFile), true);
        if (!is_array($counties)) {
            throw new \RuntimeException("Invalid JSON in $countiesFile");
        }
        $rows = [];
        foreach ($counties as $county) {
            foreach ($county['states'] ?? [] as $region) {
                $rows[] = ['county_id' => (int)$county['id'], 'state_id' => (int)$region['state_id']];
            }
        }
        return $rows;
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        // Ensure PATH_BASE constant is resolved from global namespace
        $rootDir = dirname(\PATH_BASE);

        $io->title('Exporting SQL Server data to ' . $rootDir);

        // Add a schema creation if it doesn't exist
        $worldSql = "-- Generated at " . date('Y-m-d H:i:s') . "\n\n";
        $worldSql .= "IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name = 'world')
        EXEC('CREATE SCHEMA world');\n\n";

        // Add foreign key disabling at the beginning
        $worldSql .= "-- Disable foreign key constraints\n";
        $worldSql .= "EXEC sp_MSforeachtable 'ALTER TABLE ? NOCHECK CONSTRAINT ALL';\n\n";

        try {
            foreach (self::TABLES as $table) {
                $io->section("Processing table: $table");

                $jsonFile = "$rootDir/json/$table.json";
                $sqlFile = "$rootDir/sqlserver/$table.sql";

                if ($table === 'county_states') {
                    // rows come from the states lists in counties.json; the table has no identity column
                    $sql = "-- Table: $table\n\n" . $this->generateTableSchema($table) . "\n\n" .
                        $this->generateSqlServerInsert($table, $this->countyStateRows("$rootDir/json/counties.json"));
                    $this->filesystem->dumpFile($sqlFile, $sql);
                    $worldSql .= $sql;
                    $io->success("Exported $table to SQL Server format");
                    continue;
                }

                if ($table !== 'counties' && !$this->filesystem->exists($jsonFile)) {
                    throw new \RuntimeException("JSON file not found: $jsonFile");
                }

                $jsonData = $this->filesystem->exists($jsonFile)
                    ? json_decode(file_get_contents($jsonFile), true) : [];
                if (json_last_error() !== JSON_ERROR_NONE) {
                    throw new \RuntimeException("Invalid JSON in $jsonFile: " . json_last_error_msg());
                }

                $sql = "-- Table: $table\n\n" .
                    $this->generateTableSchema($table) . "\n\n" .
                    ($table === 'counties' ? "ALTER TABLE world.counties NOCHECK CONSTRAINT FK_counties_parent;\n\n" : '') .
                    "SET IDENTITY_INSERT world.$table ON;\n\n" .
                    $this->generateSqlServerInsert($table, $jsonData) .
                    "SET IDENTITY_INSERT world.$table OFF;\n\n" .
                    ($table === 'counties' ? "ALTER TABLE world.counties WITH CHECK CHECK CONSTRAINT FK_counties_parent;\n\n" : '');

                $this->filesystem->dumpFile($sqlFile, $sql);
                $worldSql .= $sql;

                $io->success("Exported $table to SQL Server format");
            }

            // Add foreign key re-enabling at the end
            $worldSql .= "-- Re-enable foreign key constraints\n";
            $worldSql .= "EXEC sp_MSforeachtable 'ALTER TABLE ? CHECK CONSTRAINT ALL';\n\n";

            $this->filesystem->dumpFile("$rootDir/sqlserver/world.sql", $worldSql);
            $io->success('Successfully generated world.sql');

            return Command::SUCCESS;
        } catch (\Exception $e) {
            $io->error("Export failed: {$e->getMessage()}");
            return Command::FAILURE;
        }
    }
}
