import SwaggerParser from '@apidevtools/swagger-parser';

const specification = await SwaggerParser.validate('docs/openapi.yaml');
const expectedOperations = new Set([
  'POST /api/login',
  'GET /api/users',
  'GET /api/users/{id}',
  'PUT /api/users/{id}',
  'DELETE /api/users/{id}',
]);
const actualOperations = new Set<string>();

for (const [path, methods] of Object.entries(specification.paths ?? {})) {
  for (const [method, operation] of Object.entries(methods ?? {})) {
    if (operation && ['get', 'post', 'put', 'delete', 'patch'].includes(method)) {
      actualOperations.add(method.toUpperCase() + ' ' + path);
    }
  }
}

if (
  actualOperations.size !== expectedOperations.size ||
  [...expectedOperations].some((operation) => !actualOperations.has(operation))
) {
  throw new Error('OpenAPI deve descrever exatamente as cinco operações de negócio obrigatórias.');
}
console.info('OpenAPI válida; cinco operações obrigatórias conferidas.');
