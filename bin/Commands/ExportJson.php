<?php

namespace bin\Commands;

use bin\Support\Config;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\Filesystem\Filesystem;

class ExportJson extends Command
{
    protected static $defaultName = 'export:json';
    protected static $defaultDescription = 'Export data to JSON format';

    private Filesystem $filesystem;

    public function __construct()
    {
        parent::__construct(self::$defaultName);
        $this->filesystem = new Filesystem();
    }

    protected function configure(): void
    {
        $this->setHelp('This command exports the database to JSON format');
    }

    /** One city row of cities.json; state fields are null for a city of a country with no states (v5). */
    private function cityRow(array $city, ?int $stateId, ?string $stateName, int $countryId, string $countryName): array
    {
        return [
            'id' => (int)$city['id'],
            'name' => $city['name'],
            'county_id' => isset($city['county_id']) ? (int)$city['county_id'] : null,
            'state_id' => $stateId,
            'state_code' => $city['state_code'],
            'state_name' => $stateName,
            'country_id' => $countryId,
            'country_code' => $city['country_code'],
            'country_name' => $countryName,
            'latitude' => $city['latitude'],
            'longitude' => $city['longitude'],
            'native' => $city['native'],
            'type' => $city['type'],
            'type_local' => $city['type_local'] ?? null,
            'level' => $city['level'],
            'parent_id' => $city['parent_id'],
            'population' => $city['population'] !== null ? (int)$city['population'] : null,
            'population_year' => isset($city['population_year']) ? (int)$city['population_year'] : null,
            'timezone' => $city['timezone'],
            'translations' => $city['translations'] !== null ? json_decode($city['translations'], true) : null,
            'wikiDataId' => $city['wikiDataId'],
        ];
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $db = Config::getConfig()->getDB();
        $rootDir = dirname(PATH_BASE);

        $io->title('Exporting JSON data to ' . $rootDir);

        try {
            $r = 0; // regions
            $s = 0; // suberegions
            $i = 0; // states && states-cities
            $j = 0; // cities
            $k = 0; // countries-states-cities && countries-states
            $l = 0;
            $m = 0; // countries

            $countriesArray = array();
            $statesArray = array();
            $citiesArray = array();
            $countryStateArray = array();
            $countryCityArray = array();
            $countryStateCityArray = array();
            $regionsArray = array();
            $subregionsArray = array();
            $stateNamesArray = array();
            $cityNamesArray = array();


            // Fetching All Countries
            $sql = "SELECT * FROM countries ORDER BY name";
            $result = $db->query($sql);
            if ($result->num_rows > 0) {
                while ($row = $result->fetch_assoc()) {
                    // Pushing it into Fresh Array
                    $countriesArray[$m]['id'] = (int)$row['id'];
                    $countriesArray[$m]['name'] = $row['name'];
                    $countriesArray[$m]['iso3'] = $row['iso3'];
                    $countriesArray[$m]['iso2'] = $row['iso2'];
                    $countriesArray[$m]['numeric_code'] = $row['numeric_code'];
                    $countriesArray[$m]['phonecode'] = $row['phonecode'];
                    $countriesArray[$m]['capital'] = $row['capital'];
                    $countriesArray[$m]['currency'] = $row['currency'];
                    $countriesArray[$m]['currency_name'] = $row['currency_name'];
                    $countriesArray[$m]['currency_symbol'] = $row['currency_symbol'];
                    $countriesArray[$m]['tld'] = $row['tld'];
                    $countriesArray[$m]['native'] = $row['native'];
                    $countriesArray[$m]['population'] = $row['population'] !== null ? (int)$row['population'] : null;
                    $countriesArray[$m]['gdp'] = $row['gdp'] !== null ? (int)$row['gdp'] : null;
                    $countriesArray[$m]['region'] = $row['region'];
                    $countriesArray[$m]['region_id'] = $row['region_id'] !== null ? (int)$row['region_id'] : null;
                    $countriesArray[$m]['subregion'] = $row['subregion'];
                    $countriesArray[$m]['subregion_id'] = $row['subregion_id'] !== null ? (int)$row['subregion_id'] : null;
                    $countriesArray[$m]['nationality'] = $row['nationality'];
                    $countriesArray[$m]['area_sq_km'] = $row['area_sq_km'] !== null ? (int)$row['area_sq_km'] : null;
                    $countriesArray[$m]['postal_code_format'] = $row['postal_code_format'];
                    $countriesArray[$m]['postal_code_regex'] = $row['postal_code_regex'];
                    $countriesArray[$m]['timezones'] = $row['timezones'] !== null ? json_decode($row['timezones'], true) : null;
                    $countriesArray[$m]['translations'] = $row['translations'] !== null ? json_decode($row['translations'], true) : null;
                    $countriesArray[$m]['latitude'] = $row['latitude'];
                    $countriesArray[$m]['longitude'] = $row['longitude'];
                    $countriesArray[$m]['emoji'] = $row['emoji'];
                    $countriesArray[$m]['emojiU'] = $row['emojiU'];
                    $countriesArray[$m]['wikiDataId'] = $row['wikiDataId'];

                    $m++;
                }
            }

            // Validating Country Names
            foreach ($countriesArray as $country) {

                $countryId = (int)$country['id'];
                $countryStateCityArray[$k]['id'] = $countryId;
                $countryStateCityArray[$k]['name'] = $country['name'];
                $countryStateCityArray[$k]['iso3'] = $country['iso3'];
                $countryStateCityArray[$k]['iso2'] = $country['iso2'];
                $countryStateCityArray[$k]['numeric_code'] = $country['numeric_code'];
                $countryStateCityArray[$k]['phonecode'] = $country['phonecode'];
                $countryStateCityArray[$k]['capital'] = $country['capital'];
                $countryStateCityArray[$k]['currency'] = $country['currency'];
                $countryStateCityArray[$k]['currency_name'] = $country['currency_name'];
                $countryStateCityArray[$k]['currency_symbol'] = $country['currency_symbol'];
                $countryStateCityArray[$k]['tld'] = $country['tld'];
                $countryStateCityArray[$k]['native'] = $country['native'];
                $countryStateCityArray[$k]['population'] = $country['population'] !== null ? (int)$country['population'] : null;
                $countryStateCityArray[$k]['gdp'] = $country['gdp'] !== null ? (int)$country['gdp'] : null;
                $countryStateCityArray[$k]['region'] = $country['region'];
                $countryStateCityArray[$k]['region_id'] = $country['region_id'] !== null ? (int)$country['region_id'] : null;
                $countryStateCityArray[$k]['subregion'] = $country['subregion'];
                $countryStateCityArray[$k]['subregion_id'] = $country['subregion_id'] !== null ? (int)$country['subregion_id'] : null;
                $countryStateCityArray[$k]['nationality'] = $country['nationality'];
                $countryStateCityArray[$k]['timezones'] = $country['timezones'];
                $countryStateCityArray[$k]['translations'] = $country['translations'];
                $countryStateCityArray[$k]['latitude'] = $country['latitude'];
                $countryStateCityArray[$k]['longitude'] = $country['longitude'];
                $countryStateCityArray[$k]['emoji'] = $country['emoji'];
                $countryStateCityArray[$k]['emojiU'] = $country['emojiU'];

                // BREAK:: Sneaking in between to prepare country city array
                $countryCityArray[$k]['name'] = $country['name'];
                $countryCityArray[$k]['cities'] = array();

                // CONTINUE:: Filling up CountryStateCity Arry
                $countryStateCityArray[$k]['states'] = array();

                // Fetching All States Based on Country
                $sql = "SELECT states.*, countries.name AS country_name FROM states JOIN countries ON states.country_id = countries.id WHERE country_id=$countryId ORDER BY NAME";
                $stateResult = $db->query($sql);

                $stateNamesArray = array();
                if ($stateResult->num_rows > 0) {
                    while ($state = $stateResult->fetch_assoc()) {

                        // Only States Array
                        $stateId = (int)$state['id'];
                        $stateName = $state['name'];
                        $countryName = $state['country_name'];
                        $statesArray[$i]['id'] = $stateId;
                        $statesArray[$i]['name'] = $stateName;
                        $statesArray[$i]['country_id'] = $countryId;
                        $statesArray[$i]['country_code'] = $state['country_code'];
                        $statesArray[$i]['country_name'] = $state['country_name'];
                        $statesArray[$i]['iso2'] = $state['iso2'];
                        $statesArray[$i]['iso3166_2'] = $state['iso3166_2'];
                        $statesArray[$i]['fips_code'] = $state['fips_code'];
                        $statesArray[$i]['type'] = $state['type'];
                        $statesArray[$i]['type_local'] = $state['type_local'] ?? null;
                        $statesArray[$i]['level'] = $state['level'];
                        $statesArray[$i]['parent_id'] = $state['parent_id'];
                        $statesArray[$i]['native'] = $state['native'];
                        $statesArray[$i]['latitude'] = $state['latitude'];
                        $statesArray[$i]['longitude'] = $state['longitude'];
                        $statesArray[$i]['timezone'] = $state['timezone'];
                        $statesArray[$i]['translations'] = $state['translations'] !== null ? json_decode($state['translations'], true) : null;
                        $statesArray[$i]['wikiDataId'] = $state['wikiDataId'];
                        $statesArray[$i]['population'] = $state['population'] !== null ? (int)$state['population'] : null;
                        $statesArray[$i]['population_year'] = isset($state['population_year']) ? (int)$state['population_year'] : null;

                        // For Country State Array
                        $stateArr = array(
                            'id' => $stateId,
                            'name' => $stateName,
                            'iso2' => $state['iso2'],
                            'iso3166_2' => $state['iso3166_2'],
                            'native' => $state['native'],
                            'latitude' => $state['latitude'],
                            'longitude' => $state['longitude'],
                            'type' => $state['type'],
                            'timezone' => $state['timezone'],
                        );

                        array_push($stateNamesArray, $stateName);

                        // Fetching All Cities Based on Country & State
                        $sql = "SELECT * FROM cities WHERE country_id=$countryId AND state_id=$stateId ORDER BY NAME";
                        $cityResult = $db->query($sql);

                        $cityNamesArray = array();
                        if ($cityResult->num_rows > 0) {
                            while ($city = $cityResult->fetch_assoc()) {

                                // Only Cities Array
                                $cityId = (int)$city['id'];
                                $cityName = $city['name'];
                                $citiesArray[$j] = $this->cityRow($city, $stateId, $stateName, $countryId, $countryName);

                                // For State City Array
                                array_push($cityNamesArray, array(
                                    'id' => $cityId,
                                    'name' => $cityName,
                                    'county_id' => isset($city['county_id']) ? (int)$city['county_id'] : null,
                                    'latitude' => $city['latitude'],
                                    'longitude' => $city['longitude'],
                                    'timezone' => $city['timezone']
                                ));

                                $j++;
                            }
                        }

                        // Completing CountryStateCity Array State by State
                        $stateArr['cities'] = $cityNamesArray;
                        array_push($countryStateCityArray[$k]['states'], $stateArr);

                        $i++;
                    }
                }

                // v5: cities of a country with no states (e.g. Western Sahara) have a null state; they go in the flat
                // list with null state fields and in this country's own `cities` array (empty for most countries)
                $countryStateCityArray[$k]['cities'] = array();
                $sql = "SELECT * FROM cities WHERE country_id=$countryId AND state_id IS NULL ORDER BY NAME";
                $directResult = $db->query($sql);
                if ($directResult->num_rows > 0) {
                    while ($city = $directResult->fetch_assoc()) {
                        $citiesArray[$j] = $this->cityRow($city, null, null, $countryId, $country['name']);
                        array_push($countryStateCityArray[$k]['cities'], array(
                            'id' => (int)$city['id'],
                            'name' => $city['name'],
                            'county_id' => isset($city['county_id']) ? (int)$city['county_id'] : null,
                            'latitude' => $city['latitude'],
                            'longitude' => $city['longitude'],
                            'timezone' => $city['timezone']
                        ));
                        $j++;
                    }
                }

                // Completing Country States Array
                $countryStateArray[$k]['name'] = $country['name'];
                $countryStateArray[$k]['states'] = $stateNamesArray;

                // Fetching All Cities Based on Country
                $sql = "SELECT name FROM cities WHERE country_id=$countryId ORDER BY NAME";
                $citiesResult = $db->query($sql);

                $citiesNamesArray = array();
                if ($citiesResult->num_rows > 0) {
                    while ($city = $citiesResult->fetch_assoc()) {
                        // For State City Array
                        array_push($citiesNamesArray, $city['name']);
                    }
                }

                $countryCityArray[$k]['cities'] = $citiesNamesArray;

                $k++;
            }

            // Fetching All Regions
            $sql = "SELECT * FROM regions ORDER BY name";
            $result = $db->query($sql);
            if ($result->num_rows > 0) {
                while ($row = $result->fetch_assoc()) {
                    // Pushing it into Fresh Array
                    $regionsArray[$r]['id'] = (int)$row['id'];
                    $regionsArray[$r]['name'] = $row['name'];
                    $regionsArray[$r]['translations'] = $row['translations'] !== null ? json_decode($row['translations'], true) : null;
                    $regionsArray[$r]['wikiDataId'] = $row['wikiDataId'];

                    $r++;
                }
            }


            $sql = "SELECT * FROM subregions ORDER BY name";
            $result = $db->query($sql);
            if ($result->num_rows > 0) {
                while ($row = $result->fetch_assoc()) {
                    // Pushing it into Fresh Array
                    $subregionsArray[$s]['id'] = (int)$row['id'];
                    $subregionsArray[$s]['name'] = $row['name'];
                    $subregionsArray[$s]['region_id'] = (int)$row['region_id'];
                    $subregionsArray[$s]['translations'] = $row['translations'] !== null ? json_decode($row['translations'], true) : null;
                    $subregionsArray[$s]['wikiDataId'] = $row['wikiDataId'];
                    $s++;
                }
            }

            // Counties are optional for databases that predate phase 2b.
            $countiesArray = [];
            $hasCounties = $db->query("SHOW TABLES LIKE 'counties'");
            if ($hasCounties && $hasCounties->num_rows > 0) {
                // v5: a county of several regions has no state of its own; its regions come from county_states
                $regions = [];
                $hasRegions = $db->query("SHOW TABLES LIKE 'county_states'");
                if ($hasRegions && $hasRegions->num_rows > 0) {
                    $links = $db->query("SELECT cs.county_id, cs.state_id, s.iso2 FROM county_states cs " .
                        "JOIN states s ON s.id = cs.state_id ORDER BY cs.county_id, cs.state_id");
                    while ($link = $links->fetch_assoc()) {
                        $regions[(int)$link['county_id']][] = ['state_id' => (int)$link['state_id'], 'state_code' => $link['iso2']];
                    }
                }
                $result = $db->query("SELECT * FROM counties ORDER BY country_code, id");
                while ($row = $result->fetch_assoc()) {
                    $county = [];
                    $county['id'] = $row['id'] !== null ? (int)$row['id'] : null;
                    $county['name'] = $row['name'];
                    $county['state_id'] = $row['state_id'] !== null ? (int)$row['state_id'] : null;
                    $county['state_code'] = $row['state_code'];
                    $county['states'] = $regions[(int)$row['id']] ?? null;   // null: the county has its own state
                    $county['country_id'] = $row['country_id'] !== null ? (int)$row['country_id'] : null;
                    $county['country_code'] = $row['country_code'];
                    $county['type'] = $row['type'];
                    $county['type_local'] = $row['type_local'];
                    $county['level'] = $row['level'] !== null ? (int)$row['level'] : null;
                    $county['parent_id'] = $row['parent_id'] !== null ? (int)$row['parent_id'] : null;
                    $county['latitude'] = $row['latitude'];
                    $county['longitude'] = $row['longitude'];
                    $county['native'] = $row['native'];
                    $county['population'] = $row['population'] !== null ? (int)$row['population'] : null;
                    $county['population_year'] = isset($row['population_year']) ? (int)$row['population_year'] : null;
                    $county['timezone'] = $row['timezone'];
                    $county['translations'] = $row['translations'] !== null ? json_decode($row['translations'], true) : null;
                    $county['wikiDataId'] = $row['wikiDataId'];
                    $countiesArray[] = $county;
                }
            }

            // Fetching All Postcodes (issue #1039) — graceful skip if table missing
            $postcodesArray = array();
            $p = 0;
            $hasPostcodes = $db->query("SHOW TABLES LIKE 'postcodes'");
            if ($hasPostcodes && $hasPostcodes->num_rows > 0) {
                $sql = "SELECT * FROM postcodes ORDER BY country_code, code";
                $result = $db->query($sql);
                if ($result && $result->num_rows > 0) {
                    while ($row = $result->fetch_assoc()) {
                        $postcodesArray[$p]['id'] = (int)$row['id'];
                        $postcodesArray[$p]['code'] = $row['code'];
                        $postcodesArray[$p]['country_id'] = (int)$row['country_id'];
                        $postcodesArray[$p]['country_code'] = $row['country_code'];
                        $postcodesArray[$p]['state_id'] = $row['state_id'] !== null ? (int)$row['state_id'] : null;
                        $postcodesArray[$p]['state_code'] = $row['state_code'];
                        $postcodesArray[$p]['city_id'] = $row['city_id'] !== null ? (int)$row['city_id'] : null;
                        $postcodesArray[$p]['locality_name'] = $row['locality_name'];
                        $postcodesArray[$p]['type'] = $row['type'];
                        $postcodesArray[$p]['latitude'] = $row['latitude'];
                        $postcodesArray[$p]['longitude'] = $row['longitude'];
                        $postcodesArray[$p]['source'] = $row['source'];
                        $postcodesArray[$p]['wikiDataId'] = $row['wikiDataId'];
                        $p++;
                    }
                }
            }

            $io->writeln('Total Regions Count : ' . count($regionsArray));
            $io->writeln('Total Subregions Count : ' . count($subregionsArray));
            $io->writeln('Total Countries Count : ' . count($countriesArray));
            $io->writeln('Total States Count : ' . count($statesArray));
            $io->writeln('Total Counties Count : ' . count($countiesArray));
            $io->writeln('Total Cities Count : ' . count($citiesArray));
            $io->writeln('Total Postcodes Count : ' . count($postcodesArray));

            // Add a Space
            $io->newLine();

            $exports = [
                '/json/regions.json' => $regionsArray,
                '/json/subregions.json' => $subregionsArray,
                '/json/countries.json' => $countriesArray,
                '/json/states.json' => $statesArray,
                '/json/counties.json' => $countiesArray,
                '/json/cities.json' => $citiesArray,
                '/json/postcodes.json' => $postcodesArray,
                '/json/countries+states.json' => $countryStateArray,
                '/json/countries+cities.json' => $countryCityArray,
                '/json/countries+states+cities.json' => $countryStateCityArray
            ];

            foreach ($exports as $file => $data) {
                $this->filesystem->dumpFile(
                    $rootDir . $file,
                    json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT) . PHP_EOL
                );
                $io->success("Exported to $file");
            }

            $db->close();
            return Command::SUCCESS;
        } catch (\Exception $e) {
            $io->error("Export failed: {$e->getMessage()}");
            return Command::FAILURE;
        }
    }
}
