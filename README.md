## Dev

1. Clonar el repositorio
2. Crear un .env basado en el .env.template
3. Ejecutar el comando `docker compose -f docker-compose.prod.yml build`
4. Ejecutar el comando `docker compose up --build`

# Prod

1. Clonar el repositorio
2. Crear un .env basado en el .env.template
3. Ejecutar el comando `docker compose -f docker-compose.prod.yml build`
4. Ejecutar el comando `docker compose -f docker-compose.prod.yml up -d`

## Pruebas de la rama

Ejecuta `bun run test:branch` (o `bun test:branch`) para probar solo los archivos de `test/` relacionados con cambios de la rama frente a `origin/main`. También incluye cambios locales y pruebas nuevas. Para usar otra base: `TEST_BASE_REF=develop bun run test:branch`.

Cada archivo TypeScript modificado en `src/` debe tener una prueba con la misma ruta relativa y sufijo `.test.ts` o `.spec.ts`. Por ejemplo, `src/modules/orders/orders.service.ts` corresponde a `test/modules/orders/orders.service.test.ts`. Si falta alguna prueba, el comando muestra las rutas esperadas y termina con error, aun cuando las pruebas encontradas pasen.
