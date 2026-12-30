CREATE TABLE IF NOT EXISTS "EstaleiroJornadaEspecial" (data date PRIMARY KEY, "fimMinutos" integer NOT NULL CHECK ("fimMinutos" BETWEEN 420 AND 1020));
