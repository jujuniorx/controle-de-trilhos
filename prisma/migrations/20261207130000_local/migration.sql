-- Cadastro de locais (cidades de origem e destino) com a grafia certa. Os de "revisar" têm duas cidades no mesmo
-- campo ou são teste: o escritório decide em Locais.
CREATE TABLE IF NOT EXISTS "Local" (
  "id" TEXT NOT NULL,
  "nome" TEXT NOT NULL,
  "chave" TEXT NOT NULL,
  "revisar" BOOLEAN NOT NULL DEFAULT false,
  "sugestao" TEXT,
  "criadoPor" TEXT,
  "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Local_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Local_nome_key" ON "Local"("nome");
CREATE UNIQUE INDEX IF NOT EXISTS "Local_chave_key" ON "Local"("chave");

INSERT INTO "Local" ("id", "nome", "chave", "revisar", "sugestao") VALUES
  ('loc_altotaquari', 'ALTO TAQUARI', 'ALTOTAQUARI', false, NULL),
  ('loc_araraquara', 'ARARAQUARA', 'ARARAQUARA', false, NULL),
  ('loc_bauru', 'BAURU', 'BAURU', false, NULL),
  ('loc_catigua', 'CATIGUÁ', 'CATIGUA', false, NULL),
  ('loc_caucaiadoalto', 'CAUCAIA DO ALTO', 'CAUCAIADOALTO', false, NULL),
  ('loc_chapadaodosul', 'CHAPADÃO DO SUL', 'CHAPADAODOSUL', false, NULL),
  ('loc_cruzeiro', 'CRUZEIRO', 'CRUZEIRO', false, NULL),
  ('loc_candidorodrigues', 'CÂNDIDO RODRIGUES', 'CANDIDORODRIGUES', false, NULL),
  ('loc_embuguacu', 'EMBU-GUAÇU', 'EMBUGUACU', false, NULL),
  ('loc_evangelista', 'EVANGELISTA', 'EVANGELISTA', false, NULL),
  ('loc_fernandoprestes', 'FERNANDO PRESTES', 'FERNANDOPRESTES', false, NULL),
  ('loc_inocencia', 'INOCÊNCIA', 'INOCENCIA', false, NULL),
  ('loc_itiquira', 'ITIQUIRA', 'ITIQUIRA', false, NULL),
  ('loc_itirapina', 'ITIRAPINA', 'ITIRAPINA', false, NULL),
  ('loc_itu', 'ITU', 'ITU', false, NULL),
  ('loc_jales', 'JALES', 'JALES', false, NULL),
  ('loc_juizdefora', 'JUIZ DE FORA', 'JUIZDEFORA', false, NULL),
  ('loc_mirasol', 'MIRASOL', 'MIRASOL', false, NULL),
  ('loc_paratinga', 'PARATINGA', 'PARATINGA', false, NULL),
  ('loc_pindorama', 'PINDORAMA', 'PINDORAMA', false, NULL),
  ('loc_pontagrossa', 'PONTA GROSSA', 'PONTAGROSSA', false, NULL),
  ('loc_resende', 'RESENDE', 'RESENDE', false, NULL),
  ('loc_rioclaro', 'RIO CLARO', 'RIOCLARO', false, NULL),
  ('loc_riodejaneiro', 'RIO DE JANEIRO', 'RIODEJANEIRO', false, NULL),
  ('loc_santaadelia', 'SANTA ADÉLIA', 'SANTAADELIA', false, NULL),
  ('loc_santos', 'SANTOS', 'SANTOS', false, NULL),
  ('loc_saocarlos', 'SÃO CARLOS', 'SAOCARLOS', false, NULL),
  ('loc_saovicente', 'SÃO VICENTE', 'SAOVICENTE', false, NULL),
  ('loc_sorocaba', 'SOROCABA', 'SOROCABA', false, NULL),
  ('loc_fernandoprestescatigua', 'FERNANDO PRESTES / CATIGUÁ', 'FERNANDOPRESTESCATIGUA', true, NULL),
  ('loc_fernandoprestesecandidorodrigues', 'FERNANDO PRESTES E CÂNDIDO RODRIGUES', 'FERNANDOPRESTESECANDIDORODRIGUES', true, NULL),
  ('loc_saocarlosararaquara', 'SÃO CARLOS / ARARAQUARA', 'SAOCARLOSARARAQUARA', true, NULL),
  ('loc_saovicenteparatinga', 'SÃO VICENTE / PARATINGA', 'SAOVICENTEPARATINGA', true, NULL),
  ('loc_testerevisao', 'TESTE-REVISAO', 'TESTEREVISAO', true, NULL)
ON CONFLICT DO NOTHING;
