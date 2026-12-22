-- El inicio abre la web de cada marca. Completa las webs que aún no estaban cargadas.
UPDATE "Partner"
SET "web" = 'https://tecportglobal.com/'
WHERE "nombre" = 'TECPORT' AND ("web" IS NULL OR "web" = '');

UPDATE "Partner"
SET "web" = 'https://participacion-estudiantil.pucp.edu.pe/agrupaciones/coexpucp'
WHERE "nombre" = 'COEX PUCP' AND ("web" IS NULL OR "web" = '');

UPDATE "Partner"
SET "web" = 'https://sociosimportadores.com/'
WHERE "nombre" = 'Socios Importadores' AND ("web" IS NULL OR "web" = '');

UPDATE "Partner"
SET "web" = 'https://www.certus.edu.pe/'
WHERE "nombre" = 'CERTUS' AND ("web" IS NULL OR "web" = '');

UPDATE "Partner"
SET "web" = 'https://sarmientoacademia.com/'
WHERE "nombre" = 'Sarmiento Academia' AND ("web" IS NULL OR "web" = '');
