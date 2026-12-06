-- Grouped member profile fields (data minimisation, 2026-12-06).
--
-- Sign-up now collects a faculty (required), a region of origin (optional)
-- and a 4-year birth-year range (optional) instead of the exact major,
-- country of origin and year of birth; the year of study is no longer asked.
-- The browser turns the typed year into the range, so the exact year never
-- reaches the database.
--
-- This migration
--   1. adds members.faculty, members.region_of_origin, members.birth_year_group
--      with CHECK constraints listing the allowed values (the same lists as
--      supabase/functions/_shared/memberDemographics.js: change both together);
--   2. converts existing members' major / country_of_origin / year_of_birth
--      into the new columns (one-time; unmatched free-text majors stay NULL
--      for an administrator to set);
--   3. converts sign-ups started on the old form (up to 7 days unconfirmed)
--      when their members row is inserted (members_derive_grouped_fields);
--   4. clears the new columns when a member is anonymised, wherever that
--      happens (members_clear_grouped_fields_on_anonymize).
--
-- The old columns (major, country_of_origin, year_of_birth, year_number) are
-- kept for now and are no longer written by the new form. Dropping them, with
-- the private.legacy_* helpers and the derive trigger, is a separate later
-- migration once the conversion has been checked.
--
-- Order: backup -> this migration -> Edge Functions -> frontend. Nothing is
-- removed, so the current frontend and functions keep working in between.
-- Apply DEV first, then production, as this single file plus its ledger row.

-- 1. New columns ---------------------------------------------------------------

ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS faculty text,
  ADD COLUMN IF NOT EXISTS region_of_origin text,
  ADD COLUMN IF NOT EXISTS birth_year_group text;

ALTER TABLE public.members
  ADD CONSTRAINT members_faculty_check CHECK (
    faculty IS NULL OR faculty IN (
      'economics_business', 'humanities', 'law', 'science', 'social_behavioural_sciences',
      'medicine', 'dentistry', 'interdisciplinary', 'other_uva', 'not_uva'
    )
  ),
  ADD CONSTRAINT members_region_of_origin_check CHECK (
    region_of_origin IS NULL OR region_of_origin IN (
      'east_asia', 'southeast_asia', 'south_asia', 'middle_east_central_asia', 'europe',
      'north_america', 'latin_america_caribbean', 'africa', 'oceania'
    )
  ),
  -- Fixed 4-year blocks counted from 2000: ..., 1996-1999, 2000-2003, 2004-2007.
  ADD CONSTRAINT members_birth_year_group_check CHECK (
    birth_year_group IS NULL OR (
      birth_year_group ~ '^[0-9]{4}-[0-9]{4}$'
      AND (left(birth_year_group, 4)::int - 2000) % 4 = 0
      AND right(birth_year_group, 4)::int = left(birth_year_group, 4)::int + 3
    )
  );

COMMENT ON COLUMN public.members.faculty IS
  'UvA faculty group chosen at sign-up (key; labels in src/domain/member/memberDemographics.js).';
COMMENT ON COLUMN public.members.region_of_origin IS
  'World region chosen at sign-up instead of the country of origin.';
COMMENT ON COLUMN public.members.birth_year_group IS
  '4-year birth-year range, e.g. 2004-2007. The exact year is not stored.';

-- 2. Conversion helpers (old values -> groups) ----------------------------------
-- In the private schema: not reachable through the API.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.legacy_birth_year_group(birth_year integer)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN birth_year IS NULL OR birth_year < 1900 OR birth_year > 2100 THEN NULL
    ELSE (2000 + 4 * floor((birth_year - 2000) / 4.0)::int)::text
      || '-' || (2000 + 4 * floor((birth_year - 2000) / 4.0)::int + 3)::text
  END;
$$;

-- Every country the old sign-up list offered maps to exactly one region.
CREATE OR REPLACE FUNCTION private.legacy_country_region(country text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN country IS NULL OR btrim(country) = '' THEN NULL
    WHEN btrim(country) IN (
      'China', 'Japan', 'Mongolia', 'North Korea', 'South Korea', 'Taiwan'
    ) THEN 'east_asia'
    WHEN btrim(country) IN (
      'Brunei', 'Cambodia', 'Indonesia', 'Laos', 'Malaysia', 'Myanmar', 'Philippines', 'Singapore',
      'Thailand', 'Timor-Leste', 'Vietnam'
    ) THEN 'southeast_asia'
    WHEN btrim(country) IN (
      'Afghanistan', 'Bangladesh', 'Bhutan', 'India', 'Maldives', 'Nepal', 'Pakistan', 'Sri Lanka'
    ) THEN 'south_asia'
    WHEN btrim(country) IN (
      'Armenia', 'Azerbaijan', 'Bahrain', 'Egypt', 'Georgia', 'Iran', 'Iraq', 'Israel', 'Jordan',
      'Kazakhstan', 'Kuwait', 'Kyrgyzstan', 'Lebanon', 'Oman', 'Palestine', 'Qatar',
      'Saudi Arabia', 'Syria', 'Tajikistan', 'Turkey', 'Turkmenistan', 'United Arab Emirates',
      'Uzbekistan', 'Yemen'
    ) THEN 'middle_east_central_asia'
    WHEN btrim(country) IN (
      'Albania', 'Andorra', 'Austria', 'Belarus', 'Belgium', 'Bosnia and Herzegovina', 'Bulgaria',
      'Croatia', 'Cyprus', 'Czech Republic', 'Czechia', 'Denmark', 'Estonia', 'Finland', 'France',
      'Germany', 'Greece', 'Hungary', 'Iceland', 'Ireland', 'Italy', 'Kosovo', 'Latvia',
      'Liechtenstein', 'Lithuania', 'Luxembourg', 'Malta', 'Moldova', 'Monaco', 'Montenegro',
      'Netherlands', 'North Macedonia', 'Norway', 'Poland', 'Portugal', 'Romania', 'Russia',
      'San Marino', 'Serbia', 'Slovakia', 'Slovenia', 'Spain', 'Sweden', 'Switzerland', 'Ukraine',
      'United Kingdom', 'Vatican City'
    ) THEN 'europe'
    WHEN btrim(country) IN (
      'Canada', 'United States'
    ) THEN 'north_america'
    WHEN btrim(country) IN (
      'Argentina', 'Bahamas', 'Barbados', 'Belize', 'Bolivia', 'Brazil', 'Chile', 'Colombia',
      'Costa Rica', 'Cuba', 'Dominica', 'Dominican Republic', 'Ecuador', 'El Salvador', 'Grenada',
      'Guatemala', 'Guyana', 'Haiti', 'Honduras', 'Jamaica', 'Mexico', 'Nicaragua', 'Panama',
      'Paraguay', 'Peru', 'Saint Kitts and Nevis', 'Saint Lucia',
      'Saint Vincent and the Grenadines', 'Suriname', 'Trinidad and Tobago', 'Uruguay', 'Venezuela'
    ) THEN 'latin_america_caribbean'
    WHEN btrim(country) IN (
      'Algeria', 'Angola', 'Benin', 'Botswana', 'Burkina Faso', 'Burundi', 'Cameroon',
      'Cape Verde', 'Central African Republic', 'Chad', 'Comoros', 'Congo', 'Djibouti',
      'Equatorial Guinea', 'Eritrea', 'Eswatini', 'Ethiopia', 'Gabon', 'Gambia', 'Ghana', 'Guinea',
      'Guinea-Bissau', 'Kenya', 'Lesotho', 'Liberia', 'Libya', 'Madagascar', 'Malawi', 'Mali',
      'Mauritania', 'Mauritius', 'Morocco', 'Mozambique', 'Namibia', 'Niger', 'Nigeria', 'Rwanda',
      'Sao Tome and Principe', 'Senegal', 'Seychelles', 'Sierra Leone', 'Somalia', 'South Africa',
      'South Sudan', 'Sudan', 'Tanzania', 'Togo', 'Tunisia', 'Uganda', 'Zambia', 'Zimbabwe'
    ) THEN 'africa'
    WHEN btrim(country) IN (
      'Australia', 'Fiji', 'Kiribati', 'Marshall Islands', 'Micronesia', 'Nauru', 'New Zealand',
      'Palau', 'Papua New Guinea', 'Samoa', 'Solomon Islands', 'Tonga', 'Tuvalu', 'Vanuatu'
    ) THEN 'oceania'
    ELSE NULL
  END;
$$;

-- Every programme the old sign-up list offered maps to one faculty; a member
-- of another university becomes not_uva; typed (custom) majors fall back to
-- keywords, otherwise NULL.
CREATE OR REPLACE FUNCTION private.legacy_major_faculty(major text, university text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN nullif(btrim(university), '') IS NOT NULL
      AND university NOT ILIKE '%university of amsterdam%'
      AND university NOT ILIKE '%universiteit van amsterdam%'
      AND university !~* '\muva\M'
      THEN 'not_uva'
    WHEN major IS NULL OR btrim(major) = '' THEN NULL
    WHEN lower(btrim(major)) IN (
      'accountancy', 'accountancy and control', 'actuarial science',
      'actuarial science and mathematical finance', 'algemene economie', 'asset management',
      'banking and regulation', 'bedrijfseconomie', 'behavioral economics and game theory',
      'business', 'business administration', 'business analytics', 'business economics',
      'business information technology management', 'consumer marketing', 'corporate finance',
      'data science and business analytics', 'development economics', 'digital marketing',
      'econometrics', 'econometrics and data science', 'economics',
      'economics and business economics', 'entrepreneurship', 'environmental economics', 'finance',
      'financial econometrics', 'financial management', 'fiscale economie',
      'international business', 'international finance and trade', 'leadership and management',
      'management of international business and trade', 'managerial economics and strategy',
      'monetary policy and banking', 'neuroeconomics', 'political economy', 'quantitative finance',
      'real estate finance', 'strategy', 'strategy and ai transformation'
    ) THEN 'economics_business'
    WHEN lower(btrim(major)) IN (
      'european competition law and regulation', 'european union law', 'fiscaal recht',
      'gezondheidsrecht', 'informatierecht', 'international and european law',
      'international and transnational criminal law', 'international criminal law (llm)',
      'international tax law (advanced llm)', 'international trade and investment law',
      'law & finance (llm)', 'privaatrecht', 'publiekrecht', 'rechtsgeleerdheid', 'strafrecht',
      'technology governance (advanced llm)', 'transnational and european private law'
    ) THEN 'law'
    WHEN lower(btrim(major)) IN (
      'advanced matter and energy physics', 'analytical sciences', 'artificial intelligence',
      'astronomy and astrophysics', 'biologie', 'biological sciences', 'biology',
      'bioinformatics and systems biology', 'biomedical sciences', 'biophysics and biophotonics',
      'brain and cognitive sciences', 'brain and cognitive sciences (research)', 'chemistry',
      'chemistry of life', 'computational science', 'computer science', 'data science',
      'earth sciences', 'forensic science', 'human-computer interaction', 'informatica',
      'information studies', 'logic', 'mathematics', 'molecular sciences', 'natuurkunde',
      'physics and astronomy', 'quantum computer science', 'scheikunde',
      'science for energy and sustainability', 'security and network engineering',
      'software engineering', 'stochastics and financial mathematics', 'wiskunde'
    ) THEN 'science'
    WHEN lower(btrim(major)) IN (
      'geneeskunde', 'geneeskunde (medicine)', 'medical informatics', 'medische informatiekunde'
    ) THEN 'medicine'
    WHEN lower(btrim(major)) IN (
      'tandheelkunde', 'tandheelkunde (dentistry)'
    ) THEN 'dentistry'
    WHEN lower(btrim(major)) IN (
      'ancient studies', 'arabisch', 'arabische taal en cultuur', 'archaeology',
      'archaeology and heritage', 'archival and information studies',
      'art and performance research studies', 'arts and culture', 'arts and culture (research)',
      'boekwetenschap', 'classics and ancient civilizations',
      'cognition language and communication', 'communication and information',
      'comparative cultural analysis', 'comparative literature',
      'conservation and restoration of cultural heritage', 'cultural analysis',
      'cultural data & ai', 'curating art and cultures', 'documentary and fiction', 'duits',
      'duitslandstudies', 'engels', 'english language and culture',
      'english literature and culture', 'european politics and external relations',
      'european studies', 'film studies', 'filosofie', 'frans', 'franse taal en cultuur',
      'gender and sexuality', 'general linguistics', 'geschiedenis',
      'global arts culture and politics', 'global arts, culture and politics',
      'global cross-media cultures', 'godsdienst en levensbeschouwing',
      'griekse en latijnse taal en cultuur', 'hebreeuws', 'hebreeuwse taal en cultuur',
      'heritage and memory studies', 'heritage studies', 'history (research)',
      'holocaust and genocide studies', 'international dramaturgy', 'italiaans', 'italië studies',
      'jewish studies', 'journalism and media', 'journalism media and globalisation',
      'kunstgeschiedenis', 'language and society', 'language literature and education',
      'latijnse taal en cultuur', 'latin american studies', 'linguistics',
      'linguistics and communication', 'literary and cultural analysis', 'literary studies',
      'literary studies (research)', 'literature culture and society', 'media and culture',
      'media and information', 'media studies', 'media studies (research)',
      'middle eastern studies', 'museum studies', 'music studies', 'muziekwetenschap',
      'nederlands', 'nederlands als tweede taal en meertaligheid', 'nederlandse taal en cultuur',
      'new media and digital culture', 'nieuwgriekse taal en cultuur', 'philosophy',
      'philosophy (research)', 'preservation and presentation of the moving image',
      'redacteur/editor', 'religiewetenschappen', 'religious studies', 'russisch',
      'scandinavië studies', 'sign language linguistics', 'slavische talen en culturen', 'spaans',
      'spaanse en latijns-amerikaanse studies', 'theaterwetenschap', 'theatre studies',
      'theology and religious studies', 'translation studies'
    ) THEN 'humanities'
    WHEN lower(btrim(major)) IN (
      'aardrijkskunde', 'behavioral data science', 'brain & cognition in society',
      'child development and education (research)', 'coaching & vitality in organisations',
      'communication science', 'communication science (research)', 'computational social science',
      'conflict resolution and governance', 'consultancy & organisational development',
      'cultural anthropology and development sociology', 'cultural and social anthropology',
      'cultural psychology', 'gezondheidszorgpsychologie', 'global communication science',
      'health promotion & behaviour change', 'human geography', 'human geography and planning',
      'human resource & career management', 'interdisciplinaire sociale wetenschap',
      'international development studies', 'international development studies (research)',
      'international relations', 'maatschappijleer', 'medical anthropology and sociology',
      'onderwijswetenschappen', 'orthopedagogiek', 'pedagogical sciences',
      'pedagogische wetenschappen', 'persuasive communication',
      'plus education/communication combinations', 'political communication',
      'political geography', 'political science', 'political theory', 'psychology',
      'psychology (research)', 'public policy', 'public policy and governance', 'social influence',
      'social sciences (research)', 'sociology', 'spatial analysis',
      'spatial sustainability studies', 'sport and performance psychology',
      'training & development', 'urban and regional planning', 'urban geography',
      'urban studies (research)', 'visual anthropology', 'youth at risk'
    ) THEN 'social_behavioural_sciences'
    WHEN lower(btrim(major)) IN (
      'bèta-gamma', 'complex systems and policy', 'future planet studies',
      'liberal arts and sciences (auc)', 'politics psychology law and economics (pple)',
      'science technology & innovation', 'sustainability', 'universitaire pabo van amsterdam'
    ) THEN 'interdisciplinary'
    WHEN lower(btrim(major)) IN (
      'master’s qualifying programme (mqp) – oncampus amsterdam',
      'pre-master''s programmes (uva bridging)'
    ) THEN 'other_uva'
    WHEN major ~* '(liberal arts|\mauc\M|\mpple\M|future planet|bèta-gamma)' THEN 'interdisciplinary'
    WHEN major ~* '(tandheelkunde|dentist)' THEN 'dentistry'
    WHEN major ~* '(geneeskunde|medicine|medical)' THEN 'medicine'
    WHEN major ~* '(\mlaw\M|recht|\mllm\M)' THEN 'law'
    WHEN major ~* '(business|econom|financ|accountan|marketing|management)' THEN 'economics_business'
    WHEN major ~* '(psycholog|sociolog|politic|anthropolog|pedagog|geograph|communication science|social)' THEN 'social_behavioural_sciences'
    WHEN major ~* '(physics|chemi|biolog|mathemat|computer|informatica|data science|artificial intelligence|astronom|earth science)' THEN 'science'
    WHEN major ~* '(history|histor|philosoph|linguist|literat|languag|cultur|media|film|theat|music|art|religio|studies)' THEN 'humanities'
    ELSE NULL
  END;
$$;

REVOKE ALL ON FUNCTION private.legacy_birth_year_group(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.legacy_country_region(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.legacy_major_faculty(text, text) FROM PUBLIC, anon, authenticated;

-- 3. Convert existing members ---------------------------------------------------
-- The audit trigger records one entry per converted member (actor: migration).

UPDATE public.members
SET faculty = coalesce(faculty, private.legacy_major_faculty(major, "University")),
    region_of_origin = coalesce(region_of_origin, private.legacy_country_region(country_of_origin)),
    birth_year_group = coalesce(birth_year_group, private.legacy_birth_year_group(year_of_birth))
WHERE identity_anonymized_at IS NULL
  AND (
    (faculty IS NULL AND private.legacy_major_faculty(major, "University") IS NOT NULL)
    OR (region_of_origin IS NULL AND private.legacy_country_region(country_of_origin) IS NOT NULL)
    OR (birth_year_group IS NULL AND private.legacy_birth_year_group(year_of_birth) IS NOT NULL)
  );

-- 4. Sign-ups started on the old form ------------------------------------------

CREATE OR REPLACE FUNCTION private.members_derive_grouped_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.identity_anonymized_at IS NOT NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.faculty IS NULL AND NEW.major IS NOT NULL THEN
    NEW.faculty := private.legacy_major_faculty(NEW.major, NEW."University");
  END IF;
  IF NEW.region_of_origin IS NULL AND NEW.country_of_origin IS NOT NULL THEN
    NEW.region_of_origin := private.legacy_country_region(NEW.country_of_origin);
  END IF;
  IF NEW.birth_year_group IS NULL AND NEW.year_of_birth IS NOT NULL THEN
    NEW.birth_year_group := private.legacy_birth_year_group(NEW.year_of_birth);
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.members_derive_grouped_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS members_derive_grouped_fields ON public.members;
CREATE TRIGGER members_derive_grouped_fields
  BEFORE INSERT ON public.members
  FOR EACH ROW EXECUTE FUNCTION private.members_derive_grouped_fields();

-- 5. Anonymisation clears the grouped fields ------------------------------------
-- The retention and deletion functions set identity_anonymized_at and clear
-- the old profile columns; this keeps the new ones in step without changing
-- each of those functions.

CREATE OR REPLACE FUNCTION private.members_clear_grouped_fields_on_anonymize()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.identity_anonymized_at IS NOT NULL THEN
    NEW.faculty := NULL;
    NEW.region_of_origin := NULL;
    NEW.birth_year_group := NULL;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.members_clear_grouped_fields_on_anonymize() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS members_clear_grouped_fields_on_anonymize ON public.members;
CREATE TRIGGER members_clear_grouped_fields_on_anonymize
  BEFORE INSERT OR UPDATE ON public.members
  FOR EACH ROW EXECUTE FUNCTION private.members_clear_grouped_fields_on_anonymize();
