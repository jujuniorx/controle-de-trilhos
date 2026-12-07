-- Peso por metro dos novos perfis: 60 kg/m, como o TR60 (toneladas por metro).
INSERT INTO "FatorPerfil" ("perfil", "fator") VALUES ('UIC60', 0.06), ('GB60', 0.06) ON CONFLICT ("perfil") DO NOTHING;
