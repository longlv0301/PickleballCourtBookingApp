-- schema.sql already holds table locks for the enclosing transaction.
-- The team's seed uses fixed foreign keys and court IDs inside map_layout.
-- Never mix it into a database that already contains any application records.
SELECT NOT (
    EXISTS (SELECT 1 FROM users) OR EXISTS (SELECT 1 FROM court_types)
    OR EXISTS (SELECT 1 FROM facilities) OR EXISTS (SELECT 1 FROM courts)
    OR EXISTS (SELECT 1 FROM bookings)
) AS seed_empty \gset

\if :seed_empty
    -- Empty tables can have advanced identity counters after earlier deletions.
    -- RESTART is transactional, keeping the team's fixed references consistent.
    ALTER TABLE users ALTER COLUMN id RESTART WITH 1;
    ALTER TABLE court_types ALTER COLUMN id RESTART WITH 1;
    ALTER TABLE facilities ALTER COLUMN id RESTART WITH 1;
    ALTER TABLE courts ALTER COLUMN id RESTART WITH 1;
    ALTER TABLE bookings ALTER COLUMN id RESTART WITH 1;
    \ir ../../src/main/resources/data.sql
    \echo 'Team demo data inserted into empty tables.'
\else
    \echo 'Existing records detected: demo seed skipped; all records preserved.'
\endif
