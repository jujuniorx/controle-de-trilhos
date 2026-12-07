-- O 60 passa a ser sempre UIC 60 ou GB 60 (a engenharia não deixa soldar um com o outro).
ALTER TYPE "PerfilTrilho" ADD VALUE IF NOT EXISTS 'UIC60';
ALTER TYPE "PerfilTrilho" ADD VALUE IF NOT EXISTS 'GB60';
