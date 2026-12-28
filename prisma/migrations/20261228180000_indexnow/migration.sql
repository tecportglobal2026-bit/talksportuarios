-- IndexNow: direcciones ya avisadas a los buscadores y registro de cada envío.
-- CreateTable
CREATE TABLE "UrlAvisada" (
    "ruta" TEXT NOT NULL,
    "actualizado" TIMESTAMP(3) NOT NULL,
    "avisadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UrlAvisada_pkey" PRIMARY KEY ("ruta")
);

-- CreateTable
CREATE TABLE "AvisoBuscador" (
    "id" TEXT NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "codigo" INTEGER,
    "cantidad" INTEGER NOT NULL,
    "detalle" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AvisoBuscador_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AvisoBuscador_createdAt_idx" ON "AvisoBuscador"("createdAt");

