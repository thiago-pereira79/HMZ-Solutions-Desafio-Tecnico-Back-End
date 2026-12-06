# HMZ Solutions — Desafio Técnico Back-End

API REST em TypeScript para autenticação administrativa e gerenciamento de usuários com persistência em PostgreSQL. Implementa as cinco rotas do desafio, sem depender da ReqRes durante a execução.

## Execução rápida

Pré-requisito para esta opção: Docker Engine e Docker Compose. O ambiente validado usou Docker Engine 29.10.1 e Docker Compose 5.8.1.

Verifique as ferramentas:

```sh
docker --version
docker compose version
```

Crie o arquivo de ambiente somente se ainda não existir:

```sh
if [ ! -f .env ]; then
  cp .env.example .env
fi
```

Configure `JWT_SECRET` com um valor aleatório de pelo menos 43 caracteres e defina as credenciais demonstrativas. Por exemplo, gere um segredo local com `openssl rand -base64 48` e copie-o para o `.env`. Os valores do `.env.example` são ilustrativos.

Se o PostgreSQL já foi inicializado em um volume, mantenha `POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB` compatíveis com esse banco. Editar a senha no `.env` não altera a senha da role armazenada no PostgreSQL.

Inicie os serviços e execute o seed explicitamente:

```sh
docker compose up --build -d
docker compose ps
docker compose --profile seed run --rm seed
```

O serviço `migrate` aplica migrations pendentes antes de a API iniciar. O seed não é executado automaticamente.

A API local fica em <http://127.0.0.1:3000>. Faça login:

```sh
curl -sS http://127.0.0.1:3000/api/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@example.test","password":"Admin-HMZ-Demo-2026!"}'
```

Se alterar as credenciais demonstrativas no `.env`, use esses valores no login.

Copie o token retornado para a variável `TOKEN` e use-o nas rotas administrativas:

```sh
TOKEN='<token retornado pelo login>'
curl -sS 'http://127.0.0.1:3000/api/users?page=1&per_page=5' \
  -H "Authorization: Bearer $TOKEN"
```

## Escopo e funcionalidades

O catálogo administrável contém o administrador demonstrativo protegido e 12 usuários fictícios. A API oferece login administrativo, listagem paginada, consulta individual, atualização parcial e exclusão física.

O documento Back-End menciona CRUD completo, mas especifica somente cinco rotas e não define `POST /api/users`. Por isso, não há endpoint público de criação, cadastro, recuperação de senha, upload, envio de e-mail ou interface gráfica.

As respostas de usuário contêm apenas os campos públicos compatíveis com a referência: `id`, `email`, `first_name`, `last_name` e `avatar`. Senhas e hashes não são retornados.

## Tecnologias

As versões de bibliotecas abaixo estão fixadas em `package.json` e `pnpm-lock.yaml`. Runtime e imagens de infraestrutura são informados separadamente.

| Categoria                  | Tecnologias                                                                                                 |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Linguagem e runtime        | TypeScript 5.9.3 em modo strict; Node.js 24.22.3 LTS; pnpm 11.25.0                                          |
| Framework e API            | Express 5.3.0                                                                                               |
| Banco de dados e ORM       | PostgreSQL 17.12; Prisma 7.10.1; `@prisma/adapter-pg` 7.10.1; `pg` 8.23.1                                   |
| Autenticação e segurança   | `jsonwebtoken` 9.0.3; Argon2id via `hash-wasm` 4.13.0; Helmet 8.3.0; CORS 2.8.6; `express-rate-limit` 8.7.5 |
| Validação                  | Zod 4.6.7                                                                                                   |
| Observabilidade            | Pino 10.4.0; `pino-http` 11.0.0                                                                             |
| Testes                     | Vitest 4.1.12; Supertest 7.3.2                                                                              |
| Qualidade de código        | ESLint 10.16.0; Prettier 3.10.2                                                                             |
| Infraestrutura e automação | Docker; Docker Compose; GitHub Actions                                                                      |

O Dockerfile usa `node:24.22.3-bookworm-slim`; o Compose usa `postgres:17.12-alpine`. As versões do Engine e do Compose acima são as verificadas no ambiente de validação.

## Arquitetura

A aplicação é um monólito modular. `src/app.ts` configura o Express sem abrir uma porta, enquanto `src/server.ts` conecta o Prisma, inicia o servidor e trata encerramentos. Isso permite testar a aplicação HTTP sem iniciar o processo de produção.

Controllers recebem requisições e formatam respostas; services concentram regras de negócio e operações Prisma; middlewares tratam autenticação, validação, logs e erros. Configuração, banco de dados e utilitários ficam separados por responsabilidade.

```text
src/
  app.ts
  server.ts
  config/
  database/
  errors/
  middlewares/
  modules/
    auth/
    users/
  utils/
prisma/
  schema.prisma
  migrations/
  seed.ts
tests/
  unit/
  integration/
docs/
  openapi.yaml
```

Não há camada Repository separada: com uma entidade principal e acesso feito pelo Prisma nos services, outra abstração não acrescentaria benefício concreto.

## Banco de dados

A tabela `users` representa `User` com identificador inteiro, `firstName`, `lastName`, e-mail único, `passwordHash`, avatar opcional, perfil `ADMIN` ou `USER` e datas de criação e atualização. A migration também define `is_protected` e `is_demo_seeded` para proteger a conta principal e identificar registros do seed.

Migrations versionadas em `prisma/migrations/` recriam as tabelas em um banco vazio. `pnpm db:migrate:deploy` aplica apenas migrations pendentes e não apaga dados existentes.

O seed cria um administrador e 12 usuários fictícios com IDs estáveis de 1 a 13. Usa upsert, pode ser repetido sem duplicar registros e não remove dados fora do conjunto demonstrativo. As senhas são armazenadas com Argon2id, nunca em texto puro.

A conta administrativa principal é protegida contra exclusão. O administrador autenticado também não pode excluir a própria conta. Os demais usuários são removidos fisicamente pelo endpoint de exclusão.

O Prisma Studio é opcional e deve ser tratado como ferramenta administrativa local. Ele pode exibir hashes e outros campos internos do banco; não exponha sua interface nem compartilhe capturas indiscriminadamente.

## Instalação e configuração

### Obter o projeto

Repositório: `HMZ-Solutions-Desafio-Tecnico-Back-End`.

```sh
git clone https://github.com/thiago-pereira79/HMZ-Solutions-Desafio-Tecnico-Back-End.git
cd HMZ-Solutions-Desafio-Tecnico-Back-End
```

### Pré-requisitos

Para executar somente com Docker, é necessário Docker Engine e Docker Compose. Node.js e PostgreSQL não precisam estar instalados no host.

Para executar localmente, instale Node.js 24.22.3, pnpm 11.25.0 e PostgreSQL 17.12. Confira:

```sh
node --version
pnpm --version
psql --version
```

### Variáveis de ambiente

Se `.env` não existir, crie-o com o bloco condicional da seção Execução rápida; não sobrescreva um `.env` existente. Configure o segredo JWT, as credenciais demonstrativas e as variáveis necessárias ao modo de execução.

| Variável                                                                             | Uso                                                                                                                                                   |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                                       | Conexão usada ao executar a aplicação e comandos Prisma no host. Em Docker, a API e os serviços de banco recebem conexões internas pelo serviço `db`. |
| `TEST_DATABASE_URL`                                                                  | Conexão dos testes e do reset; deve apontar para PostgreSQL local descartável com nome terminado em `_test`.                                          |
| `JWT_SECRET`, `JWT_EXPIRES_IN`                                                       | Assinatura HS256 e validade do token; padrão de 15 minutos.                                                                                           |
| `CORS_ORIGINS`, `LOG_LEVEL`, `NODE_ENV`, `PORT`                                      | Origens permitidas, nível de log, ambiente e porta HTTP local.                                                                                        |
| `DEMO_SEED_ENABLED`, `DEMO_ADMIN_EMAIL`, `DEMO_ADMIN_PASSWORD`, `DEMO_USER_PASSWORD` | Controle local e credenciais do seed demonstrativo; o perfil Compose `seed` habilita o seed explicitamente.                                           |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`                                  | Role, senha e banco inicializados pelo serviço `db`; `db-test` usa o mesmo usuário e cria o banco com sufixo `_test`.                                 |
| `API_PORT`, `POSTGRES_PORT`, `TEST_POSTGRES_PORT`                                    | Portas do host publicadas, respectivamente, pela API, PostgreSQL principal e PostgreSQL de testes.                                                    |

`CORS_ORIGINS` aceita uma lista de origens separadas por vírgula. Com o valor vazio, navegadores de outras origens não são autorizados; chamadas sem cabeçalho `Origin` continuam permitidas.

O `.env.example` contém somente valores de desenvolvimento. Para PostgreSQL local, `DATABASE_URL` deve apontar ao host; dentro dos containers Compose, a conexão usa `db:5432`. Use senha compatível com URL ou codifique os caracteres reservados na URL.

Em volume PostgreSQL existente, alterar `POSTGRES_PASSWORD` no `.env` não altera a role do banco. Preserve a configuração já inicializada ou sincronize a credencial no próprio PostgreSQL antes de mudar a configuração da aplicação.

### Docker Compose

O Compose define os serviços `api`, `db` e `migrate`. O perfil `seed` contém o serviço `seed`; o perfil `test` habilita `db-test`. As portas padrão do host são 3000, 5432 e 5433, limitadas ao loopback.

O nome do projeto Compose determina os nomes de containers, rede e volumes. Execute `ps`, `logs`, seed e os demais comandos a partir do mesmo diretório e com a mesma opção `-p` quando tiver escolhido um nome explícito.

Para testar uma instância independente, confirme antes que as portas de exemplo estão livres:

```sh
lsof -nP -iTCP:3100 -iTCP:55432 -iTCP:55433 -sTCP:LISTEN
```

Se houver saída, escolha outras portas livres. Use também um nome de projeto que ainda não exista; `hmz-backend-avaliacao` é apenas o nome de exemplo. A configuração usa API em 3100, PostgreSQL principal em 55432 e PostgreSQL de teste em 55433. Repita exatamente o mesmo `-p` e os mesmos valores em todos os comandos; o nome independente cria volumes separados e preserva os volumes de outros projetos.

```sh
(
  export API_PORT=3100 POSTGRES_PORT=55432 TEST_POSTGRES_PORT=55433
  docker compose -p hmz-backend-avaliacao up --build -d
  docker compose -p hmz-backend-avaliacao --profile seed run --rm seed
  docker compose -p hmz-backend-avaliacao --profile test up -d db-test
  docker compose -p hmz-backend-avaliacao ps
  docker compose -p hmz-backend-avaliacao logs --tail=100 api
)
```

Para consultar esse ambiente depois, use novamente `docker compose -p hmz-backend-avaliacao` e os mesmos valores de porta. A API da instância fica em <http://127.0.0.1:3100>. O seed é explícito; migrations são aplicadas pelo serviço `migrate`.

### Execução local

Com PostgreSQL local vazio, crie uma role e um banco demonstrativos:

```sh
createuser --host localhost --username postgres --pwprompt hmz
createdb --host localhost --username postgres --owner hmz hmz_solutions
```

Configure `DATABASE_URL` para essa role e esse banco, usando a senha informada ao `createuser` e codificando caracteres reservados na URL. Depois instale dependências, gere o client Prisma, aplique migrations, execute o seed e inicie a API:

```sh
pnpm install --frozen-lockfile
pnpm db:generate
pnpm db:migrate:deploy
pnpm db:seed
pnpm dev
```

A aplicação conecta ao PostgreSQL antes de abrir a porta. Se a configuração ou a conexão falhar, o servidor não inicia.

## Autenticação e autorização

`POST /api/login` normaliza o e-mail, consulta o PostgreSQL, verifica a senha com Argon2id e emite JWT somente para uma conta `ADMIN`. Usuários `USER`, contas inexistentes e senhas inválidas recebem resposta genérica de credenciais inválidas.

O token usa HS256, emissor e audiência fixos e expiração configurável. Nas rotas administrativas, a API valida assinatura, algoritmo, expiração e claims; em seguida consulta novamente o usuário e seu perfil no banco.

- **401 Unauthorized:** credenciais inválidas no login ou token ausente, inválido ou expirado.
- **403 Forbidden:** token válido para uma conta existente sem perfil `ADMIN`, tentativa de autoexclusão ou exclusão da conta protegida.

Um usuário sem perfil administrativo não recebe token administrativo pelo fluxo normal de login. A autorização é conferida no servidor a cada requisição.

## Endpoints

| Método   | Endpoint         | Autenticação                                       | Finalidade e resultado                                                                                |
| -------- | ---------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `POST`   | `/api/login`     | Pública; limite de 10 tentativas por 15 min por IP | Valida credenciais administrativas e retorna `{ "token": "..." }`.                                    |
| `GET`    | `/api/users`     | Bearer `ADMIN`                                     | Lista usuários com paginação; retorna HTTP 200.                                                       |
| `GET`    | `/api/users/:id` | Bearer `ADMIN`                                     | Retorna `{ "data": usuário }`; 404 se não existir e 400 para ID inválido.                             |
| `PUT`    | `/api/users/:id` | Bearer `ADMIN`                                     | Atualiza campos permitidos e retorna os dados persistidos; 404 se ausente, 409 para e-mail duplicado. |
| `DELETE` | `/api/users/:id` | Bearer `ADMIN`                                     | Exclui fisicamente e retorna 204 sem corpo; 404 se ausente e 403 para conta protegida ou própria.     |

Todas as rotas de gerenciamento exigem `Authorization: Bearer <token>`. A API não oferece `POST /api/users`.

### Paginação e ordenação

`GET /api/users` aceita `page` e `per_page`. O padrão é `page=1` e `per_page=5`; `page` aceita inteiros de 1 a 1.000.000 e `per_page`, de 1 a 100. Os valores 5, 10 e 25 são compatíveis com o protótipo. A consulta e a contagem são feitas no PostgreSQL, em transação consistente, e a ordenação determinística é por `id` crescente.

Uma página fora do intervalo pode retornar `data: []` com o total e `total_pages` do catálogo ainda preenchidos. Se o catálogo inteiro estiver vazio, `data` também será `[]` e `total_pages` será 0.

### Atualização e erros

`PUT` aceita atualização parcial somente de `first_name`, `last_name`, `email` e `avatar`; `avatar` pode ser URL ou `null`. E-mail é normalizado. Campos desconhecidos, incluindo `id`, `role`, senha e datas, são rejeitados. A constraint única do banco trata duplicidade inclusive em concorrência.

Erros usam um envelope estável, por exemplo:

```json
{
  "error": {
    "code": "USER_NOT_FOUND",
    "message": "Usuário não encontrado."
  }
}
```

Além dos códigos descritos na tabela, as rotas podem retornar 400 para entrada inválida, 401 para autenticação inválida, 403 para autorização insuficiente e 500 para falhas internas sem detalhes sensíveis. Login também retorna 429 quando excede o limite de tentativas.

Exemplos de requisição:

```sh
curl -sS http://127.0.0.1:3000/api/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@example.test","password":"Admin-HMZ-Demo-2026!"}'
```

```sh
TOKEN='<token retornado pelo login>'
curl -sS 'http://127.0.0.1:3000/api/users?page=1&per_page=5' \
  -H "Authorization: Bearer $TOKEN"
curl -sS 'http://127.0.0.1:3000/api/users?page=2&per_page=10' \
  -H "Authorization: Bearer $TOKEN"
curl -sS http://127.0.0.1:3000/api/users/2 \
  -H "Authorization: Bearer $TOKEN"
```

A atualização e a exclusão abaixo alteram dados. Use somente o catálogo demonstrativo que possa ser recriado pelo seed.

```sh
curl -sS -X PUT http://127.0.0.1:3000/api/users/2 \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"first_name":"Ana","email":"ana@example.test"}'
curl -sS http://127.0.0.1:3000/api/users/2 \
  -H "Authorization: Bearer $TOKEN"
curl -i -X DELETE http://127.0.0.1:3000/api/users/2 \
  -H "Authorization: Bearer $TOKEN"
```

A exclusão é física. Não use a conta principal protegida como alvo.

## Documentação OpenAPI

A [especificação OpenAPI](docs/openapi.yaml) usa OpenAPI 3.1 e descreve as cinco operações, autenticação Bearer, schemas, exemplos e respostas. O arquivo pode ser importado em Swagger Editor, Postman ou outra ferramenta compatível com OpenAPI. Não há interface Swagger hospedada nem rota adicional de documentação.

## Testes e qualidade

Os testes de integração usam PostgreSQL real. Inicie o serviço `db-test` e execute o fluxo em um subshell para que `DATABASE_URL`, `TEST_DATABASE_URL`, `NODE_ENV` e `LOG_LEVEL` não alterem o ambiente do terminal:

```sh
docker compose --profile test up -d db-test
```

Esse comando usa o projeto padrão derivado do diretório. Para usar o projeto isolado da seção Docker Compose, inicie o perfil com o mesmo nome e a porta 55433:

```sh
API_PORT=3100 POSTGRES_PORT=55432 TEST_POSTGRES_PORT=55433 docker compose -p hmz-backend-avaliacao --profile test up -d db-test
```

Nos subshells de teste abaixo, mantenha o projeto `hmz-backend-avaliacao` e altere `export TEST_POSTGRES_PORT=5433` para `export TEST_POSTGRES_PORT=55433` ao usar essa instância. Repita o mesmo `-p` e os mesmos valores em qualquer comando Compose posterior.

```sh
(
  set -eu
  if [ -n "${ZSH_VERSION:-}" ]; then
    setopt NO_BANG_HIST
  fi
  set -a
  . ./.env
  set +a
  export TEST_POSTGRES_PORT=5433
  export TEST_DATABASE_URL="postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@127.0.0.1:${TEST_POSTGRES_PORT:-5433}/${POSTGRES_DB}_test?schema=public"
  export DATABASE_URL="$TEST_DATABASE_URL"
  export NODE_ENV=test
  export LOG_LEVEL=silent
  pnpm db:generate
  pnpm db:migrate:deploy
  pnpm db:seed
  pnpm test
)
```

Esse fluxo constrói a URL para o PostgreSQL local da porta de testes e para o banco com sufixo `_test`. A configuração de testes recusa host não local ou nome sem esse sufixo.

Os testes modificam usuários demonstrativos. Para repetir a suíte depois de uma execução, primeiro confirme que `.env` e `TEST_DATABASE_URL` apontam exclusivamente para o PostgreSQL descartável local terminado em `_test`. O comando `pnpm db:test:reset` é destrutivo para esse banco: remove seus dados e recria o schema pelas migrations. Depois, execute seed e testes no mesmo subshell:

```sh
(
  set -eu
  if [ -n "${ZSH_VERSION:-}" ]; then
    setopt NO_BANG_HIST
  fi
  set -a
  . ./.env
  set +a
  export TEST_POSTGRES_PORT=5433
  export TEST_DATABASE_URL="postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@127.0.0.1:${TEST_POSTGRES_PORT:-5433}/${POSTGRES_DB}_test?schema=public"
  export DATABASE_URL="$TEST_DATABASE_URL"
  export NODE_ENV=test
  export LOG_LEVEL=silent
  pnpm db:test:reset
  pnpm db:seed
  pnpm test
)
```

### Resultados da Release Candidate

| Verificação                           | Resultado                                                                                      |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Testes automatizados                  | 3 arquivos; 16 aprovados (6 unitários e 10 de integração); 0 reprovados e 0 ignorados          |
| Build, lint, typecheck e formatação   | Aprovados                                                                                      |
| OpenAPI                               | Validada                                                                                       |
| Auditoria de dependências de produção | Nenhuma vulnerabilidade conhecida encontrada no momento da execução                            |
| PostgreSQL, migrations e seed         | PostgreSQL real; migration aplicada e seed de 13 contas demonstrativas validado                |
| Docker Compose e reprodução           | Imagem e serviços validados; ambiente vazio recriado com migration e seed                      |
| Persistência                          | Atualização e exclusão confirmadas por HTTP e SQL após reinicializações da API e do PostgreSQL |
| Cobertura de código                   | Não medida                                                                                     |
| GitHub Actions                        | Workflow preparado; não executado remotamente                                                  |

## Diagnóstico de problemas

| Sintoma             | Verificação                                                                                        |
| ------------------- | -------------------------------------------------------------------------------------------------- |
| 400                 | Confira JSON, campos permitidos, ID, `page` e `per_page`. JSON malformado retorna `INVALID_JSON`.  |
| 401                 | Revise credenciais, cabeçalho Bearer, assinatura e expiração do token.                             |
| 403                 | Confirme perfil administrativo; autoexclusão e exclusão da conta principal são bloqueadas.         |
| 404                 | Diferencie rota inexistente de usuário inexistente e confira o ID.                                 |
| 409                 | O e-mail já pertence a outro usuário.                                                              |
| 413 ou 429          | Reduza o corpo HTTP ou aguarde o limite de tentativas de login.                                    |
| 500                 | Use `requestId` e código de erro dos logs; a resposta pública não inclui stack nem SQL.            |
| Falha de PostgreSQL | Confira container/serviço, host, porta, role, banco e URL. A API só inicia após conectar.          |
| Variável ausente    | Revise os nomes requeridos no `.env` sem compartilhar valores de segredo.                          |
| Porta ocupada       | Confira a porta publicada; no Compose, ajuste `API_PORT`, `POSTGRES_PORT` ou `TEST_POSTGRES_PORT`. |
| Migration pendente  | Confirme conexão e consulte `docker compose logs migrate` ou execute `pnpm db:migrate:deploy`.     |
| Seed ausente        | Execute o seed explicitamente e confirme `DEMO_SEED_ENABLED` e as credenciais demonstrativas.      |
| Token expirado      | Faça login novamente; a validade padrão é 15 minutos.                                              |

Os logs estruturados incluem identificador de requisição, método, rota, status, duração e código de erro. Não registram senha, token, cabeçalho Authorization ou URL completa do banco.

## Decisões de engenharia

- O PDF Back-End prevalece sobre o documento e os protótipos de Front-End: são implementadas somente as cinco rotas especificadas. Não foi acrescentado endpoint de criação.
- O login é local e administrativo. A ReqRes serve de referência de formato, não de autenticação ou dependência de execução.
- O `PUT` aceita atualização parcial dos quatro campos públicos para compatibilidade com o contrato demonstrativo.
- IDs estáveis e seed explícito facilitam reprodução; migrations versionadas são a forma documentada de recriar o schema, sem backup binário.
- Não foi criada camada Repository adicional porque, neste escopo de uma entidade principal, ela repetiria chamadas Prisma sem isolar uma regra ou dependência relevante.

## Limitações conhecidas

Não há cadastro público, troca ou recuperação de senha, upload de avatar, e-mail, OAuth, endpoint de health ou interface hospedada para OpenAPI. O rate limit é mantido em memória e não coordena múltiplas réplicas. A validação local não constitui declaração de prontidão para produção.

## Autor

Desenvolvido por **Thiago Pereira**.
