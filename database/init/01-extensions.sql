-- Executado apenas na criação do banco (volume vazio).
-- pgcrypto fornece funções criptográficas; os UUIDs usam gen_random_uuid().
CREATE EXTENSION IF NOT EXISTS pgcrypto;
