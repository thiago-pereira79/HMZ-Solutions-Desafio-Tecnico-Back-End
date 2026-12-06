# HMZ Solutions — Desafio Técnico Back-End

API REST independente para o desafio técnico Back-End. O projeto usa PostgreSQL real, migrations versionadas e seed demonstrativo. Não depende da ReqRes em tempo de execução.

## 1. Apresentação

A aplicação oferece autenticação administrativa e gerenciamento persistido de usuários. O Front-End existente não é necessário para executar este projeto e não foi alterado.

## 2. Objetivo

Recriar as rotas de negócio do PDF oficial Back-End, com persistência PostgreSQL e comandos reproduzíveis para reconstruir as tabelas e os dados demonstrativos.

## 3. Escopo

Há exatamente cinco rotas:

- **POST /api/login**
- **GET /api/users**
- **GET /api/users/:id**
- **PUT /api/users/:id**
- **DELETE /api/users/:id**

Não existe POST /api/users, cadastro público, interface gráfica, recuperação de senha ou dependência da Fake API. A listagem administrativa inclui a conta principal protegida e os 12 usuários fictícios seedados.

## 4. Tecnologias

Versões fixadas no lockfile:

- Node.js 24.22.3 (linha LTS; .nvmrc aponta para 24.22.3)
- pnpm 11.25.0
- TypeScript 5.9.3, modo strict
- Express 5.3.0
- Prisma ORM e Client 7.10.1, com adapter PostgreSQL @prisma/adapter-pg
- PostgreSQL 17.12
- Zod 4.6.7
- JWT jsonwebtoken 9.0.3
- hash-wasm 4.13.0 (Argon2id via WebAssembly)
- Helmet 8.3.0, CORS 2.8.6, express-rate-limit 8.7.5
- Pino 10.4.0 e pino-http 11.0.0
- Vitest 4.1.12, Supertest 7.3.2
- ESLint 10.16.0, Prettier 3.10.2

O Prisma 7 requer driver adapter e configura a URL do datasource em prisma.config.ts; seed é um comando explícito. Não foi adotado Prisma 8, que está em release candidate na documentação consultada.

## 5. Arquitetura

Monólito modular com responsabilidades pequenas:

- src/app.ts monta middlewares e rotas sem abrir porta, facilitando testes HTTP.
- src/server.ts conecta o Prisma, inicia o HTTP e trata SIGINT/SIGTERM.
- src/modules/auth valida login, compara Argon2id e assina JWT.
- src/modules/users valida contrato, aplica regras e consulta/persiste pelo Prisma.
- src/middlewares centraliza autenticação, validação, log e erros.
- src/config/env.ts valida variáveis de ambiente no início.
- prisma/ guarda schema, migration e seed.
- tests/ contém testes unitários e HTTP de integração.

A camada de repositório separada foi omitida: um único modelo e as chamadas Prisma no serviço não justificam outra abstração.

## 6. Modelagem do banco de dados

A tabela users guarda id inteiro, nomes, e-mail único, hash, avatar opcional, enum ADMIN/USER, sinalizadores internos is_protected/is_demo_seeded e timestamps. O identificador 1 é reservado à conta administrativa principal do seed. A migration cria a tabela, enum, chave primária e índice único do e-mail.

O catálogo administrável contém todos os usuários cadastrados (13 no seed), inclusive o administrador principal. A conta protegida não pode ser excluída; o administrador autenticado também não pode excluir a própria conta. A exclusão dos demais usuários é física.

## 7. Pré-requisitos

- Node.js 24.22.3 e pnpm 11.25.0.
- PostgreSQL 17.12 acessível localmente, ou Docker com Docker Compose v2.
- Nenhuma instalação automática de Docker/PostgreSQL é feita pelo projeto.

Verifique com node --version, pnpm --version, docker --version e psql --version.

## 8. Instalação

```sh
git clone <caminho-do-repositorio>
cd HMZ-Solutions-Desafio-Tecnico-Back-End
cp .env.example .env
pnpm install --frozen-lockfile
```

O projeto não cria repositório remoto. O nome sugerido para o futuro repositório é HMZ-Solutions-Desafio-Tecnico-Back-End.

## 9. Variáveis de ambiente

Copie .env.example para .env e ajuste os valores. DATABASE_URL e JWT_SECRET são obrigatórios. Use um segredo JWT aleatório com pelo menos 43 caracteres; o valor no exemplo é apenas local e deve ser substituído. Não versione .env.

CORS_ORIGINS é uma lista de origens separadas por vírgula. Para futura integração local com o Front-End, configure a origem usada por ele (por exemplo, http://localhost:5173) sem modificar o projeto Front-End. Sem origem configurada, navegadores de outras origens não recebem autorização CORS.

DEMO_SEED_ENABLED=true, DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD e DEMO_USER_PASSWORD controlam o seed. As senhas exemplo só servem ao ambiente demonstrativo. O seed recusa produção e falha quando a flag ou senhas faltam.

## 10. Execução com Docker

Com Docker Compose v2 instalado:

```sh
cp .env.example .env
# Edite .env: substitua JWT_SECRET por uma chave aleatória longa e use uma senha PostgreSQL segura em formato URL-safe.
docker compose up --build -d
docker compose ps
docker compose logs -f api
```

O banco aguarda healthcheck; o serviço migrate executa prisma migrate deploy antes da API. O seed não roda implicitamente. Para popular, execute o perfil explicitamente:

```sh
docker compose --profile seed run --rm seed
```

Para encerrar sem apagar o volume:

```sh
docker compose down
```

Para demonstrar uma recriação isolada, use outro nome de projeto Compose e uma porta livre, sem remover o volume original:

```sh
COMPOSE_PROJECT_NAME=hmz-repro API_PORT=3001 docker compose up --build -d
COMPOSE_PROJECT_NAME=hmz-repro docker compose --profile seed run --rm seed
```

Essa execução cria um volume diferente (hmz-repro_postgres_data). Confira o nome do projeto Compose e o volume alvo antes de qualquer remoção.

## 11. Execução local

Com PostgreSQL já instalado e ativo, crie uma role e banco demonstrativos (substitua ou mantenha a senha de desenvolvimento do .env.example):

```sh
psql -U postgres -h localhost -c "CREATE ROLE hmz WITH LOGIN PASSWORD 'hmz_dev_password_only';"
createdb -U postgres -h localhost -O hmz hmz_solutions
```

Ajuste DATABASE_URL no .env, depois:

```sh
pnpm install --frozen-lockfile
pnpm db:generate
pnpm db:migrate:deploy
pnpm db:seed
pnpm dev
```

A API local fica em http://localhost:3000. O servidor conecta ao PostgreSQL antes de abrir a porta. Falha de configuração ou conexão impede inicialização.

## 12. Migrations e seed

Para criar um banco vazio, primeiro crie o banco PostgreSQL (ou deixe o Compose inicializá-lo), depois execute:

```sh
pnpm db:generate
pnpm db:migrate:deploy
pnpm db:seed
```

Migrations versionadas em prisma/migrations recriam as tabelas. prisma migrate deploy aplica apenas migrations ainda pendentes e não limpa dados existentes. Não é necessário distribuir dump binário.

O seed explícito usa upsert por ID estável (1 a 13) e marca as linhas sob sua responsabilidade. Pode restaurar os registros seedados sem duplicar usuários; se encontrar um ID reservado que não foi criado pelo seed, falha antes de alterar dados. Não apaga registros fora do conjunto demonstrativo. Senhas são geradas como Argon2id no formato PHC ($argon2id$), com sal aleatório de 16 bytes, memória de 19 MiB, duas passagens e uma lane.

Para consultar sem expor hashes em exemplos, use Prisma Studio:

```sh
pnpm db:studio
```

## 13. Credenciais demonstrativas

A configuração ilustrativa em .env.example cria admin@example.test e senha Admin-HMZ-Demo-2026!; o login dos usuários comuns usa User-HMZ-Demo-2026!. Ajuste ambas no .env antes de executar o seed. São credenciais fictícias para desenvolvimento, não segredos privados nem contas de produção.

## 14. Autenticação e autorização

POST /api/login normaliza e-mail, consulta a conta no PostgreSQL, verifica a senha com Argon2id e permite token apenas a ADMIN. A resposta não contém perfil, hash ou dados adicionais, apenas token.

O JWT usa HS256 explicitamente, emissor e audiência fixos e expiração padrão de 15 minutos. O segredo vem de JWT_SECRET. Cada rota administrativa verifica assinatura, algoritmo, expiração e claims, depois reconsulta a conta e o perfil no banco. Remover ou rebaixar o administrador invalida o acesso, mesmo com token ainda não expirado.

A ReqRes é uma Fake API demonstrativa e possui regras de autenticação próprias. Esta aplicação não consulta suas contas nem imita seu token; usa contas locais com hash, JWT e autorização administrativa.

## 15. Endpoints

| Método e caminho      | Acesso                                              | Resultado                                           |
| --------------------- | --------------------------------------------------- | --------------------------------------------------- |
| POST /api/login       | Público, limitado a 10 tentativas por 15 min por IP | 200 { "token": "..." }                              |
| GET /api/users        | Bearer ADMIN                                        | Envelope paginado semelhante à ReqRes               |
| GET /api/users/:id    | Bearer ADMIN                                        | 200 { "data": { ... } } ou 404                      |
| PUT /api/users/:id    | Bearer ADMIN                                        | Atualiza parcialmente os campos públicos permitidos |
| DELETE /api/users/:id | Bearer ADMIN                                        | 204 sem corpo                                       |

A paginação usa page=1, per_page=5 por padrão, limite máximo de 100, aceita 5/10/25 e outros inteiros de 1 a 100. A ordenação é id crescente. Página sem registros retorna data: [] e total_pages: 0 quando o catálogo todo estiver vazio.

O PUT aceita campos parciais (first_name, last_name, email, avatar) por compatibilidade com o contrato de atualização da ReqRes. Campos omitidos ficam inalterados. avatar aceita URL ou null. Campos desconhecidos, inclusive role, id, senha e timestamps, são rejeitados. E-mail é aparado, convertido a minúsculas e protegido por constraint única, inclusive sob concorrência.

## 16. Exemplos de requisições

Login:

```sh
curl -sS http://localhost:3000/api/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@example.test","password":"Admin-HMZ-Demo-2026!"}'
```

Guarde o token em variável de shell:

```sh
TOKEN='<cole-o aqui>'
```

Listagem, segunda página com 10 itens e consulta:

```sh
curl -sS 'http://localhost:3000/api/users?page=1&per_page=5' -H "Authorization: Bearer $TOKEN"
curl -sS 'http://localhost:3000/api/users?page=2&per_page=10' -H "Authorization: Bearer $TOKEN"
curl -sS http://localhost:3000/api/users/2 -H "Authorization: Bearer $TOKEN"
```

Atualização, consulta persistida e exclusão:

```sh
curl -sS -X PUT http://localhost:3000/api/users/2 \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"first_name":"Ana","email":"ana@example.test"}'
curl -sS http://localhost:3000/api/users/2 -H "Authorization: Bearer $TOKEN"
curl -i -X DELETE http://localhost:3000/api/users/2 -H "Authorization: Bearer $TOKEN"
```

## 17. Documentação OpenAPI

A especificação OpenAPI 3.1 está em docs/openapi.yaml. Descreve as cinco operações, bearer JWT, schemas, exemplos e respostas. Não há uma rota adicional de Swagger.

## 18. Testes automatizados

- tests/unit valida esquemas de entrada, normalização, paginação e proteção contra mass assignment.
- tests/integration usa Supertest e PostgreSQL real. Não há substituto em memória.
- A configuração exige TEST_DATABASE_URL para ativar integração, aceitando apenas host local e nome de banco terminado em _test. Sem essa variável, os testes HTTP de integração ficam explicitamente ignorados.
- A suíte não apaga banco automaticamente. O comando destrutivo pnpm db:test:reset verifica o host e sufixo _test antes do reset.

Para preparar um banco PostgreSQL isolado de testes, crie hmz_solutions_test, exporte uma URL local e execute:

```sh
docker compose --profile test up -d db-test
set -a
source .env
set +a
export TEST_DATABASE_URL="postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@127.0.0.1:${TEST_POSTGRES_PORT:-5433}/${POSTGRES_DB}_test?schema=public"
export DATABASE_URL="$TEST_DATABASE_URL"
export NODE_ENV=test
pnpm db:generate
pnpm db:migrate:deploy
pnpm db:seed
pnpm test
```

O serviço db-test e o volume postgres_test_data são separados do PostgreSQL de desenvolvimento. A porta padrão de testes é 5433 e fica ligada somente ao loopback. Execute pnpm db:test:reset apenas quando TEST_DATABASE_URL apontar para essa base descartável local com sufixo _test; depois execute novamente pnpm db:seed. A suíte remove/atualiza contas demonstrativas e precisa ser reinicializada dessa forma antes de cada execução.

Para repetir a suíte após os testes terem alterado os dados, execute somente no banco descartável `_test`:

```sh
pnpm db:test:reset
pnpm db:seed
pnpm test
```

## 19. Qualidade e build

Comandos disponíveis:

```sh
pnpm lint
pnpm typecheck
pnpm format:check
pnpm test
pnpm build
```

pnpm build gera Prisma Client e compila TypeScript. pnpm format aplica Prettier. O workflow .github/workflows/ci.yml prepara PostgreSQL e executa instalação congelada, migration, seed, lint, typecheck, testes, build e formatação em pushes e pull requests. Ele está preparado no repositório local; não foi executado pelo GitHub.

Validação local repetida em PostgreSQL real e isolado: 3 arquivos de testes aprovados, 16 testes aprovados (6 unitários e 10 de integração), 0 reprovados e 0 ignorados. Essa suíte foi executada pelo agente em `hmz_solutions_final_test`; o responsável pelo projeto também forneceu o log de uma execução integral em `hmz_solutions_test` e informou o reset bem-sucedido, a aplicação da migration inicial e o seed de 13 contas. O CI foi preparado localmente e não foi executado remotamente pelo GitHub.

Validação de release candidate em 05/12/2026: Docker Compose reconstruiu a imagem `hmz-solutions-backend:local` e recriou API/migrador; o hash SHA-256 de `dist/src/middlewares/error-handler.js` correspondeu ao arquivo dentro do container. A reprodução iniciou PostgreSQL vazio no volume nomeado, aplicou a migration e executou o seed. A API principal é publicada somente em `127.0.0.1:3000`; a porta 5432 do banco de desenvolvimento e a 5433 do banco de teste também ficam restritas ao loopback.

Em uma base isolada `hmz_solutions_rc_test`, a imagem atual validou login, listagem, consulta, atualização e exclusão por HTTP. O ID 10 foi atualizado e o ID 11 removido; ambos os resultados foram confirmados por HTTP e SQL. Depois de reiniciar a API e o container PostgreSQL de teste, o login voltou a funcionar, o ID 10 manteve a alteração e o ID 11 continuou ausente. A consulta SQL confirmou os dados e o total 12. O volume `hmz-backend-validation_postgres_test_data` foi preservado; o ambiente demonstrativo principal não foi alterado nesse fluxo.

## 20. Diagnóstico de problemas

- **400**: confira corpo JSON, e-mail, campos permitidos, ID numérico, page >= 1 e 1 <= per_page <= 100. JSON malformado usa INVALID_JSON.
- **401**: faça login novamente; valide credenciais, cabeçalho Authorization: Bearer e expiração do token.
- **403**: a conta autenticada não tem perfil ADMIN, tenta excluir a si mesma ou a conta principal protegida.
- **404**: confirme caminho e ID; ROUTE_NOT_FOUND significa rota inexistente, USER_NOT_FOUND significa usuário ausente.
- **409**: e-mail já cadastrado; verifique outra conta antes de repetir.
- **429**: aguarde o intervalo de 15 minutos após exceder 10 tentativas de login por IP.
- **500**: use requestId e errorCode do log sanitizado para diagnosticar; resposta pública não contém stack nem SQL.
- **PostgreSQL indisponível**: confirme serviço ativo, host/porta, role, banco e URL; valide com pg_isready ou conexão psql. O servidor só abre após conectar. Nunca cole DATABASE_URL em logs/chamados.
- **Variável ausente/inválida**: confira .env sem compartilhar JWT_SECRET/senha. src/config/env.ts informa os nomes e requisitos, não os valores secretos.
- **Porta ocupada**: ajuste PORT no .env (ou API_PORT no Compose) e confirme a porta publicada.
- **Migration pendente**: verifique conexão e execute pnpm db:migrate:deploy; no Compose, consulte docker compose logs migrate.
- **Seed não executado**: confirme as variáveis DEMO_*, DEMO_SEED_ENABLED=true fora de produção e execute explicitamente pnpm db:seed ou perfil Docker seed.
- **Token expirado**: autentique novamente; a validade padrão é 15 minutos.

Logs incluem identificador da requisição, método, rota, status, duração, severidade e códigos de erro. Não registram body, senha, token, Authorization nem URL do banco. Operações de diagnóstico não exigem serviços externos.

## 21. Limitações conhecidas

Não há cadastro público, troca de senha, recuperação, avatar upload, e-mail, OAuth, frontend, observabilidade externa ou endpoint de health. O rate limit em memória é proporcional ao desafio e não substitui coordenação distribuída para múltiplas réplicas. Não foi feita declaração de prontidão para produção.

## 22. Decisões de engenharia

- O PDF Back-End tem prioridade: embora mencione “CRUD completo”, lista cinco rotas e não informa POST /api/users; portanto não foi criado endpoint de cadastro.
- O PDF Front-End e os protótipos contextualizam a interface e escolhas de dados, mas não acrescentam rotas. O seletor de linhas dos protótipos mostra tamanhos diferentes; por isso a API aceita 5, 10, 25 e outros tamanhos até 100.
- Login local protege todas as rotas de usuários; chamadas diretas à Fake API não fazem parte da execução.
- IDs estáveis 1 a 13 facilitam análise e testes; is_protected preserva a conta principal contra exclusão.
- O PUT aceita atualização parcial, decisão compatível com o endpoint demonstrativo, e só permite os quatro campos públicos definidos.
- Migrations e seed substituem backup binário para reconstruir tabelas e catálogo. Não há reset automático na inicialização.
- Prisma ORM 7.10.1 foi escolhido por ser a linha estável consultada; sua configuração usa prisma.config.ts, client gerado no projeto e adapter pg.
- O diretório de projeto é independente e não compartilha arquivos, dependências ou configuração Git com o Front-End.

## Autor

Desenvolvido por **Thiago Pereira**.

## Roteiro rápido para avaliação

1. Extraia/clone o projeto e entre no diretório.
2. Copie .env.example para .env e gere um JWT_SECRET próprio.
3. Inicie PostgreSQL com docker compose up --build -d (ou use PostgreSQL local).
4. Aplique migrations: no Compose, a etapa migrate faz isso; local, pnpm db:migrate:deploy.
5. Execute o seed: docker compose --profile seed run --rm seed ou pnpm db:seed.
6. Inicie/consulte a API em http://localhost:3000.
7. Faça login em /api/login com as credenciais de desenvolvimento configuradas.
8. Envie Authorization: Bearer <token> nas outras quatro rotas.
