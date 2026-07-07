-- Índice ANN para búsqueda semántica del Manual (Chat del Manual, M11).
-- HNSW con distancia coseno; para el corpus del MVP (cientos de fragmentos) el
-- escaneo también sería rápido, pero el índice deja listo el crecimiento a las 227 págs.
CREATE INDEX IF NOT EXISTS "manual_chunks_embedding_idx"
  ON "manual_chunks" USING hnsw ("embedding" vector_cosine_ops);
