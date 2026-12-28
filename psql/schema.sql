--
-- PostgreSQL database dump
--


-- Dumped from database version 16.16 (Ubuntu 16.16-1.pgdg24.04+1)
-- Dumped by pg_dump version 16.16 (Ubuntu 16.16-1.pgdg24.04+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.subregions DROP CONSTRAINT IF EXISTS subregions_region_id_fkey;
ALTER TABLE IF EXISTS ONLY public.states DROP CONSTRAINT IF EXISTS states_country_id_fkey;
ALTER TABLE IF EXISTS ONLY public.postcodes DROP CONSTRAINT IF EXISTS postcodes_state_id_fkey;
ALTER TABLE IF EXISTS ONLY public.postcodes DROP CONSTRAINT IF EXISTS postcodes_country_id_fkey;
ALTER TABLE IF EXISTS ONLY public.postcodes DROP CONSTRAINT IF EXISTS postcodes_city_id_fkey;
ALTER TABLE IF EXISTS ONLY public.county_states DROP CONSTRAINT IF EXISTS county_states_state_id_fkey;
ALTER TABLE IF EXISTS ONLY public.county_states DROP CONSTRAINT IF EXISTS county_states_county_id_fkey;
ALTER TABLE IF EXISTS ONLY public.countries DROP CONSTRAINT IF EXISTS countries_subregion_id_fkey;
ALTER TABLE IF EXISTS ONLY public.countries DROP CONSTRAINT IF EXISTS countries_region_id_fkey;
ALTER TABLE IF EXISTS ONLY public.counties DROP CONSTRAINT IF EXISTS counties_state_id_fkey;
ALTER TABLE IF EXISTS ONLY public.counties DROP CONSTRAINT IF EXISTS counties_parent_id_fkey;
ALTER TABLE IF EXISTS ONLY public.counties DROP CONSTRAINT IF EXISTS counties_country_id_fkey;
ALTER TABLE IF EXISTS ONLY public.cities DROP CONSTRAINT IF EXISTS cities_state_id_fkey;
ALTER TABLE IF EXISTS ONLY public.cities DROP CONSTRAINT IF EXISTS cities_county_id_fkey;
ALTER TABLE IF EXISTS ONLY public.cities DROP CONSTRAINT IF EXISTS cities_country_id_fkey;
DROP INDEX IF EXISTS public.subregions_region_id_idx;
DROP INDEX IF EXISTS public.states_country_id_idx;
DROP INDEX IF EXISTS public.postcodes_state_id_idx;
DROP INDEX IF EXISTS public.postcodes_country_id_code_idx;
DROP INDEX IF EXISTS public.postcodes_code_idx;
DROP INDEX IF EXISTS public.postcodes_city_id_idx;
DROP INDEX IF EXISTS public.county_states_state_id_idx;
DROP INDEX IF EXISTS public.countries_subregion_id_idx;
DROP INDEX IF EXISTS public.countries_region_id_idx;
DROP INDEX IF EXISTS public.counties_state_id_idx;
DROP INDEX IF EXISTS public.counties_parent_id_idx;
DROP INDEX IF EXISTS public.counties_country_id_idx;
DROP INDEX IF EXISTS public.cities_state_id_idx;
DROP INDEX IF EXISTS public.cities_county_id_idx;
DROP INDEX IF EXISTS public.cities_country_id_idx;
ALTER TABLE IF EXISTS ONLY public.subregions DROP CONSTRAINT IF EXISTS subregions_pkey;
ALTER TABLE IF EXISTS ONLY public.states DROP CONSTRAINT IF EXISTS states_pkey;
ALTER TABLE IF EXISTS ONLY public.regions DROP CONSTRAINT IF EXISTS regions_pkey;
ALTER TABLE IF EXISTS ONLY public.postcodes DROP CONSTRAINT IF EXISTS postcodes_pkey;
ALTER TABLE IF EXISTS ONLY public.county_states DROP CONSTRAINT IF EXISTS county_states_pkey;
ALTER TABLE IF EXISTS ONLY public.countries DROP CONSTRAINT IF EXISTS countries_pkey;
ALTER TABLE IF EXISTS ONLY public.counties DROP CONSTRAINT IF EXISTS counties_pkey;
ALTER TABLE IF EXISTS ONLY public.cities DROP CONSTRAINT IF EXISTS cities_pkey;
DROP TABLE IF EXISTS public.subregions;
DROP TABLE IF EXISTS public.states;
DROP TABLE IF EXISTS public.regions;
DROP TABLE IF EXISTS public.postcodes;
DROP TABLE IF EXISTS public.county_states;
DROP TABLE IF EXISTS public.countries;
DROP TABLE IF EXISTS public.counties;
DROP TABLE IF EXISTS public.cities;
SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: cities; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cities (
    id bigint NOT NULL,
    name character varying(255) NOT NULL,
    state_id bigint,
    county_id bigint,
    state_code character varying(255),
    country_id bigint NOT NULL,
    country_code character(2) NOT NULL,
    type character varying(191),
    type_local character varying(191),
    level integer,
    parent_id bigint,
    latitude numeric(10,8) NOT NULL,
    longitude numeric(11,8) NOT NULL,
    native character varying(255),
    population bigint,
    population_year integer,
    timezone character varying(255),
    translations text,
    created_at timestamp without time zone DEFAULT '2014-01-01 12:01:01'::timestamp without time zone NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    flag smallint DEFAULT 1 NOT NULL,
    "wikiDataId" character varying(255)
);


--
-- Name: COLUMN cities.state_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.cities.state_id IS 'NULL only for a city of a country with no states (v5)';


--
-- Name: COLUMN cities.population_year; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.cities.population_year IS 'Reference year of population (census or official estimate)';


--
-- Name: COLUMN cities.timezone; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.cities.timezone IS 'IANA timezone identifier (e.g., America/New_York)';


--
-- Name: COLUMN cities."wikiDataId"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.cities."wikiDataId" IS 'Rapid API GeoDB Cities';


--
-- Name: cities_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.cities ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.cities_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: counties; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.counties (
    id bigint NOT NULL,
    name character varying(255) NOT NULL,
    state_id bigint,
    state_code character varying(255),
    country_id bigint NOT NULL,
    country_code character(2) NOT NULL,
    type character varying(191),
    type_local character varying(191),
    level integer,
    parent_id bigint,
    latitude numeric(10,8) NOT NULL,
    longitude numeric(11,8) NOT NULL,
    native character varying(255),
    population bigint,
    timezone character varying(255),
    translations text,
    created_at timestamp without time zone DEFAULT '2014-01-01 12:01:01'::timestamp without time zone NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    flag smallint DEFAULT 1 NOT NULL,
    "wikiDataId" character varying(255),
    population_year integer
);


--
-- Name: COLUMN counties.state_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.counties.state_id IS 'NULL only for a county of several regions, listed in county_states (v5)';


--
-- Name: COLUMN counties.timezone; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.counties.timezone IS 'IANA timezone identifier (e.g., America/New_York)';


--
-- Name: COLUMN counties."wikiDataId"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.counties."wikiDataId" IS 'Rapid API GeoDB Cities';


--
-- Name: COLUMN counties.population_year; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.counties.population_year IS 'Reference year of population (census or official estimate)';


--
-- Name: counties_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.counties ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.counties_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: countries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.countries (
    id bigint NOT NULL,
    name character varying(100) NOT NULL,
    iso3 character(3),
    numeric_code character(3),
    iso2 character(2),
    phonecode character varying(255),
    capital character varying(255),
    currency character varying(255),
    currency_name character varying(255),
    currency_symbol character varying(255),
    tld character varying(255),
    native character varying(255),
    population bigint,
    gdp bigint,
    region character varying(255),
    region_id bigint,
    subregion character varying(255),
    subregion_id bigint,
    nationality character varying(255),
    area_sq_km double precision,
    postal_code_format character varying(255),
    postal_code_regex character varying(255),
    timezones text,
    translations text,
    latitude numeric(10,8),
    longitude numeric(11,8),
    emoji character varying(191),
    "emojiU" character varying(191),
    created_at timestamp without time zone,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    flag smallint DEFAULT 1 NOT NULL,
    "wikiDataId" character varying(255)
);


--
-- Name: COLUMN countries."wikiDataId"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.countries."wikiDataId" IS 'Rapid API GeoDB Cities';


--
-- Name: countries_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.countries ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.countries_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: county_states; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.county_states (
    county_id bigint NOT NULL,
    state_id bigint NOT NULL
);


--
-- Name: TABLE county_states; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.county_states IS 'Regions of a county of several regions (v5); a county with its own state has no rows';


--
-- Name: postcodes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.postcodes (
    id bigint NOT NULL,
    code character varying(20) NOT NULL,
    country_id bigint NOT NULL,
    country_code character(2) NOT NULL,
    state_id bigint,
    state_code character varying(255),
    city_id bigint,
    locality_name character varying(255),
    type character varying(32),
    latitude numeric(10,8),
    longitude numeric(11,8),
    source character varying(64),
    "wikiDataId" character varying(255),
    created_at timestamp without time zone DEFAULT '2014-01-01 12:01:01'::timestamp without time zone NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    flag smallint DEFAULT 1 NOT NULL
);


--
-- Name: TABLE postcodes; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.postcodes IS 'Postal codes (issue #1039) - Tier 4: one row per postcode';


--
-- Name: COLUMN postcodes.code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.postcodes.code IS 'The postal code value (alphanumeric, country-specific format)';


--
-- Name: COLUMN postcodes.locality_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.postcodes.locality_name IS 'Human-readable place name associated with the postcode';


--
-- Name: COLUMN postcodes.type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.postcodes.type IS 'Granularity: full | outward | sector | district | area';


--
-- Name: COLUMN postcodes.source; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.postcodes.source IS 'Originating data source for license/attribution tracking (e.g. openplz, wikidata, census)';


--
-- Name: COLUMN postcodes."wikiDataId"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.postcodes."wikiDataId" IS 'Wikidata Q-ID for cross-referencing';


--
-- Name: postcodes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.postcodes ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.postcodes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: regions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.regions (
    id bigint NOT NULL,
    name character varying(100) NOT NULL,
    translations text,
    created_at timestamp without time zone,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    flag smallint DEFAULT 1 NOT NULL,
    "wikiDataId" character varying(255)
);


--
-- Name: COLUMN regions."wikiDataId"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.regions."wikiDataId" IS 'Rapid API GeoDB Cities';


--
-- Name: regions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.regions ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.regions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: states; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.states (
    id bigint NOT NULL,
    name character varying(255) NOT NULL,
    country_id bigint NOT NULL,
    country_code character(2) NOT NULL,
    fips_code character varying(255),
    iso2 character varying(255),
    iso3166_2 character varying(10),
    type character varying(191),
    type_local character varying(191),
    level integer,
    parent_id bigint,
    native character varying(255),
    latitude numeric(10,8),
    longitude numeric(11,8),
    timezone character varying(255),
    translations text,
    created_at timestamp without time zone,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    flag smallint DEFAULT 1 NOT NULL,
    "wikiDataId" character varying(255),
    population character varying(255),
    population_year integer
);


--
-- Name: COLUMN states.timezone; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.states.timezone IS 'IANA timezone identifier (e.g., America/New_York)';


--
-- Name: COLUMN states."wikiDataId"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.states."wikiDataId" IS 'Rapid API GeoDB Cities';


--
-- Name: COLUMN states.population_year; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.states.population_year IS 'Reference year of population (census or official estimate)';


--
-- Name: states_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.states ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.states_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: subregions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subregions (
    id bigint NOT NULL,
    name character varying(100) NOT NULL,
    translations text,
    region_id bigint NOT NULL,
    created_at timestamp without time zone,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    flag smallint DEFAULT 1 NOT NULL,
    "wikiDataId" character varying(255)
);


--
-- Name: COLUMN subregions."wikiDataId"; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.subregions."wikiDataId" IS 'Rapid API GeoDB Cities';


--
-- Name: subregions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.subregions ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.subregions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: cities cities_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cities
    ADD CONSTRAINT cities_pkey PRIMARY KEY (id);


--
-- Name: counties counties_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.counties
    ADD CONSTRAINT counties_pkey PRIMARY KEY (id);


--
-- Name: countries countries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.countries
    ADD CONSTRAINT countries_pkey PRIMARY KEY (id);


--
-- Name: county_states county_states_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.county_states
    ADD CONSTRAINT county_states_pkey PRIMARY KEY (county_id, state_id);


--
-- Name: postcodes postcodes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.postcodes
    ADD CONSTRAINT postcodes_pkey PRIMARY KEY (id);


--
-- Name: regions regions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.regions
    ADD CONSTRAINT regions_pkey PRIMARY KEY (id);


--
-- Name: states states_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.states
    ADD CONSTRAINT states_pkey PRIMARY KEY (id);


--
-- Name: subregions subregions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subregions
    ADD CONSTRAINT subregions_pkey PRIMARY KEY (id);


--
-- Name: cities_country_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cities_country_id_idx ON public.cities USING btree (country_id);


--
-- Name: cities_county_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cities_county_id_idx ON public.cities USING btree (county_id);


--
-- Name: cities_state_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX cities_state_id_idx ON public.cities USING btree (state_id);


--
-- Name: counties_country_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX counties_country_id_idx ON public.counties USING btree (country_id);


--
-- Name: counties_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX counties_parent_id_idx ON public.counties USING btree (parent_id);


--
-- Name: counties_state_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX counties_state_id_idx ON public.counties USING btree (state_id);


--
-- Name: countries_region_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX countries_region_id_idx ON public.countries USING btree (region_id);


--
-- Name: countries_subregion_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX countries_subregion_id_idx ON public.countries USING btree (subregion_id);


--
-- Name: county_states_state_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX county_states_state_id_idx ON public.county_states USING btree (state_id);


--
-- Name: postcodes_city_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX postcodes_city_id_idx ON public.postcodes USING btree (city_id);


--
-- Name: postcodes_code_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX postcodes_code_idx ON public.postcodes USING btree (code);


--
-- Name: postcodes_country_id_code_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX postcodes_country_id_code_idx ON public.postcodes USING btree (country_id, code);


--
-- Name: postcodes_state_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX postcodes_state_id_idx ON public.postcodes USING btree (state_id);


--
-- Name: states_country_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX states_country_id_idx ON public.states USING btree (country_id);


--
-- Name: subregions_region_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX subregions_region_id_idx ON public.subregions USING btree (region_id);


--
-- Name: cities cities_country_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cities
    ADD CONSTRAINT cities_country_id_fkey FOREIGN KEY (country_id) REFERENCES public.countries(id);


--
-- Name: cities cities_county_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cities
    ADD CONSTRAINT cities_county_id_fkey FOREIGN KEY (county_id) REFERENCES public.counties(id) ON DELETE SET NULL;


--
-- Name: cities cities_state_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cities
    ADD CONSTRAINT cities_state_id_fkey FOREIGN KEY (state_id) REFERENCES public.states(id);


--
-- Name: counties counties_country_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.counties
    ADD CONSTRAINT counties_country_id_fkey FOREIGN KEY (country_id) REFERENCES public.countries(id);


--
-- Name: counties counties_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.counties
    ADD CONSTRAINT counties_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.counties(id) ON DELETE SET NULL;


--
-- Name: counties counties_state_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.counties
    ADD CONSTRAINT counties_state_id_fkey FOREIGN KEY (state_id) REFERENCES public.states(id);


--
-- Name: countries countries_region_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.countries
    ADD CONSTRAINT countries_region_id_fkey FOREIGN KEY (region_id) REFERENCES public.regions(id);


--
-- Name: countries countries_subregion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.countries
    ADD CONSTRAINT countries_subregion_id_fkey FOREIGN KEY (subregion_id) REFERENCES public.subregions(id);


--
-- Name: county_states county_states_county_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.county_states
    ADD CONSTRAINT county_states_county_id_fkey FOREIGN KEY (county_id) REFERENCES public.counties(id) ON DELETE CASCADE;


--
-- Name: county_states county_states_state_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.county_states
    ADD CONSTRAINT county_states_state_id_fkey FOREIGN KEY (state_id) REFERENCES public.states(id);


--
-- Name: postcodes postcodes_city_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.postcodes
    ADD CONSTRAINT postcodes_city_id_fkey FOREIGN KEY (city_id) REFERENCES public.cities(id) ON DELETE SET NULL;


--
-- Name: postcodes postcodes_country_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.postcodes
    ADD CONSTRAINT postcodes_country_id_fkey FOREIGN KEY (country_id) REFERENCES public.countries(id);


--
-- Name: postcodes postcodes_state_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.postcodes
    ADD CONSTRAINT postcodes_state_id_fkey FOREIGN KEY (state_id) REFERENCES public.states(id) ON DELETE SET NULL;


--
-- Name: states states_country_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.states
    ADD CONSTRAINT states_country_id_fkey FOREIGN KEY (country_id) REFERENCES public.countries(id);


--
-- Name: subregions subregions_region_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subregions
    ADD CONSTRAINT subregions_region_id_fkey FOREIGN KEY (region_id) REFERENCES public.regions(id);


--
-- PostgreSQL database dump complete
--


