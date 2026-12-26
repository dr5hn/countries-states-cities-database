import { gunzipSync } from 'node:zlib';
import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { countyStates, localStateIds, seedCityRow } from './city-state.ts';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required');
const prisma = new PrismaClient({ adapter: new PrismaMariaDb(databaseUrl) });
const API_BASE = 'https://raw.githubusercontent.com/dr5hn/countries-states-cities-database/master/json/';
// Large exports are not in git: they are assets of each export release (json-<name>.json.gz).
const RELEASE_BASE = 'https://github.com/dr5hn/countries-states-cities-database/releases/latest/download/';
const RELEASE_ONLY = new Set(['cities']);

/** Fetch an export's rows (untyped JSON): small tables from master, large ones from the latest export release;
 * counties may be absent in older releases. */
async function fetchData(endpoint: string): Promise<any[]> {
  if (RELEASE_ONLY.has(endpoint)) {
    const response = await fetch(`${RELEASE_BASE}json-${endpoint}.json.gz`);
    if (!response.ok) throw new Error(`Failed to fetch ${endpoint} from the latest release: ${response.status}`);
    return JSON.parse(gunzipSync(Buffer.from(await response.arrayBuffer())).toString('utf8')) as any[];
  }
  const response = await fetch(`${API_BASE}${endpoint}.json`);
  if (endpoint === 'counties' && response.status === 404) return [];
  if (!response.ok) throw new Error(`Failed to fetch ${endpoint}: ${response.status}`);
  return (await response.json()) as any[];
}

async function main() {
  console.log('Seeding started...');

  // Seed Regions
  const regions = await fetchData('regions');
  await prisma.region.createMany({
    data: regions.map(({ name, translations, wikiDataId }) => ({
      name,
      translations: translations == null ? null : JSON.stringify(translations),
      wikiDataId,
    })),
    skipDuplicates: true,
  });

  // Fetch all regions after insertion
  const regionMap = new Map((await prisma.region.findMany()).map(r => [r.name, r.id]));

  // Seed Subregions
  const subregions = await fetchData('subregions');
  const subregionData = subregions
    .map(({ name, translations, wikiDataId, region }) => {
      const regionId = regionMap.get(region);
      return regionId ? { name, translations: translations == null ? null : JSON.stringify(translations), wikiDataId, regionId } : null;
    })
    .filter(Boolean);

  await prisma.subregion.createMany({ data: subregionData, skipDuplicates: true });

  // Fetch all subregions after insertion
  const subregionMap = new Map((await prisma.subregion.findMany()).map(sr => [sr.name, sr.id]));

  // Seed Countries
  const countries = await fetchData('countries');
  const countryData = countries.map(country => ({
    name: country.name,
    iso3: country.iso3,
    iso2: country.iso2,
    numericCode: country.numeric_code,
    phoneCode: country.phone_code,
    capital: country.capital,
    currency: country.currency,
    currencyName: country.currency_name,
    currencySymbol: country.currency_symbol,
    tld: country.tld,
    native: country.native,
    region: country.region,
    subregion: country.subregion,
    latitude: country.latitude,
    longitude: country.longitude,
    emoji: country.emoji,
    emojiU: country.emojiU,
    timezones: country.timezones == null ? null : JSON.stringify(country.timezones),
    translations: country.translations == null ? null : JSON.stringify(country.translations),
    wikiDataId: country.wikiDataId,
    regionId: regionMap.get(country.region) || null,
    subregionId: subregionMap.get(country.subregion) || null,
  }));

  await prisma.country.createMany({ data: countryData, skipDuplicates: true });

  // Fetch all countries after insertion
  const countryMap = new Map((await prisma.country.findMany()).map(c => [c.iso2, c.id]));

  // Seed States
  const states = await fetchData('states');
  const stateData = states
    .map(({ name, country_code, fips_code, iso2, type, type_local, latitude, longitude, wikiDataId, population, population_year }) => {
      const countryId = countryMap.get(country_code);
      return countryId
        ? { name, countryCode: country_code, fipsCode: fips_code, iso2, type, typeLocal: type_local ?? null, latitude, longitude, wikiDataId, population: population == null ? null : String(population), populationYear: population_year ?? null, countryId }
        : null;
    })
    .filter(Boolean);

  await prisma.state.createMany({ data: stateData, skipDuplicates: true });

  // Map source state ids to seeded ids by country and state code (names repeat within a country, codes do not)
  const stateIdMap = localStateIds(states, await prisma.state.findMany(), countryMap);
  const counties = await fetchData('counties');
  const stateCtx = {
    sourceStates: new Map(states.map(s => [s.id, { country_code: s.country_code, iso2: s.iso2 }] as const)),
    countriesWithStates: new Set<string>(states.map(s => s.country_code)),
    seededStateId: stateIdMap,
  };
  // v5: a county of several regions has no state; its regions are seeded below. An inconsistent county stops the seed.
  const countyPlaces = new Map(counties.map(c => [c.id, countyStates(c, stateCtx)] as const));
  await prisma.county.createMany({
    data: counties.map(c => ({
      id: c.id, name: c.name,
      stateId: countyPlaces.get(c.id).stateId, stateCode: c.state_code ?? null,
      countryId: countryMap.get(c.country_code), countryCode: c.country_code,
      type: c.type, typeLocal: c.type_local ?? null, level: c.level,
      latitude: c.latitude, longitude: c.longitude, native: c.native,
      population: c.population == null ? null : BigInt(c.population),
      populationYear: c.population_year ?? null,
      timezone: c.timezone,
      translations: c.translations == null ? null : JSON.stringify(c.translations),
      wikiDataId: c.wikiDataId,
    })),
    skipDuplicates: true,
  });
  // Parents may appear later in the source export.
  for (const county of counties.filter(c => c.parent_id != null)) {
    await prisma.county.update({ where: { id: county.id }, data: { parentId: county.parent_id } });
  }
  await prisma.countyState.createMany({
    data: [...countyPlaces].flatMap(([countyId, place]) => place.regions.map(stateId => ({ countyId, stateId }))),
    skipDuplicates: true,
  });

  // Seed Cities: a stateless city (a country with no states, v5) gets a null state; an inconsistent city stops the seed
  const cities = await fetchData('cities');
  // a linked city must sit in its county's country and in its state or one of its regions (v5); otherwise the seed stops
  const countyIndex = new Map(counties.map(c => [c.id, { country_code: c.country_code, place: countyPlaces.get(c.id) }] as const));
  const cityData = cities.map((city) => seedCityRow(city, { countryMap, stateCtx, counties: countyIndex }));

  await prisma.city.createMany({ data: cityData, skipDuplicates: true });

  console.log('Seeding completed!');
}

main()
  .catch((e) => {
    console.error('Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
