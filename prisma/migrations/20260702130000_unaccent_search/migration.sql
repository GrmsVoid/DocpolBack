-- Búsqueda insensible a acentos y robusta ante locales que parten tokens con
-- tildes (ej. "Extorsión" -> "extorsi"+"n"). Se aplica unaccent() ANTES de
-- to_tsvector, tanto en los triggers como en la consulta (ver cases.service).

CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE OR REPLACE FUNCTION cases_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    to_tsvector('spanish', unaccent(coalesce(NEW.title, '') || ' ' || coalesce(NEW.crime_type, '')));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION documents_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    to_tsvector('spanish', unaccent(coalesce(NEW.correlative, '') || ' ' || coalesce(NEW.title, '')));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Backfill de filas existentes (los triggers solo disparan en INSERT/UPDATE).
UPDATE cases SET search_vector =
  to_tsvector('spanish', unaccent(coalesce(title, '') || ' ' || coalesce(crime_type, '')));
UPDATE documents SET search_vector =
  to_tsvector('spanish', unaccent(coalesce(correlative, '') || ' ' || coalesce(title, '')));
