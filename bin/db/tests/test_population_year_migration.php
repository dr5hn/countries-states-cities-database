<?php

/**
 * population_year on states and counties, on a dedicated scratch database (its name must end in _test; it is dropped
 * first): the fresh schema and the upgrade give the same column, old rows keep an empty year, and it can be rolled back.
 * Run: php bin/db/tests/test_population_year_migration.php   (MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, TEST_DB)
 */
declare(strict_types=1);

require dirname(__DIR__, 2).'/vendor/autoload.php';
require dirname(__DIR__).'/migrations/20261226000000_add_population_year_to_states_and_counties.php';

$host = getenv('MYSQL_HOST') ?: '127.0.0.1';
$user = getenv('MYSQL_USER') ?: 'root';
$pass = getenv('MYSQL_PASSWORD') ?: '';
$db = getenv('TEST_DB') ?: 'csc_population_year_test';
if (!preg_match('/^[a-z0-9_]+_test$/', $db)) {
    throw new InvalidArgumentException("TEST_DB must be a scratch database whose name ends in _test, got {$db}");
}

$server = new PDO("mysql:host={$host};charset=utf8mb4", $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$server->exec("DROP DATABASE IF EXISTS `{$db}`");
$server->exec("CREATE DATABASE `{$db}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
$pdo = new PDO("mysql:host={$host};dbname={$db};charset=utf8mb4", $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$pdo->exec(file_get_contents(dirname(__DIR__).'/schema.sql'));

$failures = [];
/**
 * Name, order, type, nullability and comment of every column. Defaults are left out: after an ALTER outside UTC, MySQL
 * prints a timestamp default in the session's zone, although it still writes the same moment.
 */
$columns = fn (string $table): array => array_map(
    fn (array $c): array => array_intersect_key($c, array_flip(['Field', 'Type', 'Null', 'Comment'])),
    $pdo->query("SHOW FULL COLUMNS FROM {$table}")->fetchAll(PDO::FETCH_ASSOC)
);
$fresh = ['states' => $columns('states'), 'counties' => $columns('counties')];
$pdo->exec("INSERT INTO countries (id, name, iso2, iso3) VALUES (233, 'United States', 'US', 'USA')");
$pdo->exec("INSERT INTO states (id, name, country_id, country_code, iso2, population, population_year) VALUES (1416, 'California', 233, 'US', 'CA', '39538223', 2020)");
$pdo->exec("INSERT INTO counties (id, name, state_id, state_code, country_id, country_code, latitude, longitude, population, population_year) VALUES (1, 'Orange County', 1416, 'CA', 233, 'US', 33.67, -117.78, 3186989, 2020)");

$adapter = new Phinx\Db\Adapter\MysqlAdapter([
    'host' => $host, 'name' => $db, 'user' => $user, 'pass' => $pass, 'port' => 3306, 'charset' => 'utf8mb4',
]);
/** Run the migration forwards, or backwards through phinx's own reversal. */
$migrate = function (bool $up) use ($adapter): void {
    $migration = new AddPopulationYearToStatesAndCounties('testing', 20261226000000);
    if ($up) {
        $migration->setAdapter($adapter);
        $migration->change();

        return;
    }
    $proxy = new Phinx\Db\Adapter\ProxyAdapter($adapter);
    $migration->setAdapter($proxy);
    $migration->change();
    $proxy->executeInvertedCommands();
};

$migrate(false);
foreach (array_keys($fresh) as $table) {
    if (in_array('population_year', array_column($columns($table), 'Field'), true)) {
        $failures[] = "{$table}: the column is still there after the rollback";
    }
}
$migrate(true);
foreach ($fresh as $table => $expected) {
    if ($columns($table) !== $expected) {
        $failures[] = "{$table}: the upgraded table differs from the fresh schema: ".json_encode(array_values(array_udiff_assoc($columns($table), $expected, fn ($x, $y) => $x <=> $y)));
    }
    $row = $pdo->query("SELECT population, population_year FROM {$table}")->fetch(PDO::FETCH_ASSOC);
    if ($row['population'] === null || $row['population_year'] !== null) {
        $failures[] = "{$table}: an old row lost its population or gained a year: ".json_encode($row);
    }
}

$server->exec("DROP DATABASE `{$db}`");
if ($failures) {
    throw new RuntimeException("Population year:\n".implode("\n", $failures));
}
echo "Population year: fresh schema, rollback and upgrade all give the documented columns\n";
