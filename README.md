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

Ejecuta `bun run test:branch` para validar los archivos TypeScript nuevos o modificados en `src/` desde el ancestro común con `origin/main`. Incluye cambios locales y archivos sin seguimiento. Ignora archivos eliminados y cambios exclusivos de `test/` u otras carpetas. Puedes elegir otra base con `TEST_BASE_REF=develop bun run test:branch`.

El comando busca archivos `.test.ts` o `.spec.ts` bajo `test/` con la misma ruta relativa. Para `src/modules/orders/orders.service.ts` admite tanto `test/orders/orders.service.test.ts` como `test/modules/orders/orders.service.test.ts`. Si falta alguna prueba, el comando muestra las rutas esperadas y termina con error, aun cuando las pruebas encontradas pasen.
