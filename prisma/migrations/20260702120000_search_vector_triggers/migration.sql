-- Triggers que pueblan search_vector automáticamente (config 'spanish', SIN PII).
-- cases: título + tipo de delito. documents: correlativo + título.

CREATE OR REPLACE FUNCTION cases_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    to_tsvector('spanish', coalesce(NEW.title, '') || ' ' || coalesce(NEW.crime_type, ''));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS cases_search_vector_trg ON cases;
CREATE TRIGGER cases_search_vector_trg
  BEFORE INSERT OR UPDATE OF title, crime_type ON cases
  FOR EACH ROW EXECUTE FUNCTION cases_search_vector_update();

CREATE OR REPLACE FUNCTION documents_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW.search_vector :=
    to_tsvector('spanish', coalesce(NEW.correlative, '') || ' ' || coalesce(NEW.title, ''));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS documents_search_vector_trg ON documents;
CREATE TRIGGER documents_search_vector_trg
  BEFORE INSERT OR UPDATE OF correlative, title ON documents
  FOR EACH ROW EXECUTE FUNCTION documents_search_vector_update();
