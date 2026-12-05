# 08. Roadmap

> **TL;DR** — MVP v1 cobre auth + match Descoberta + Limpa-Fila + JustWatch + premium gating. v2 traz Híbrido, grupos com 3+ usuários, refresh tokens, notificações e métricas. v3+ é território de oportunidade (recomendações fora de sessão, social, integração com mais plataformas).

> **Status (dez/2026):** fases 1–6 entregues; o app mobile (Expo SDK 58) roda ponta a ponta com usuários demo. Faltam JustWatch, premium gating, observabilidade e deploy.

## Fase 1 — Fundação ✅
- [x] CLAUDE.md, skills (`commit-cinematch`, `prisma-migrate`), docs em pt-BR, diagramas
- [x] `docker-compose.yml`, `.env.example`, npm workspaces, README

## Fase 2 — Schema + scaffolds ✅
- [x] Prisma schema completo + migração inicial com pgvector
- [x] Índice HNSW em migração própria (protegido pelo wrapper `prisma:migrate:dev`)
- [x] API, worker e ML dockerizados no compose

## Fase 3 — Auth, Users, Friends ✅
- [x] Auth JWT (`/auth/register`, `/auth/login`, `/auth/me`)
- [x] Users + Friends (request/accept/list/pending)
- [x] Rate limiting: limite geral por IP + limite estrito só em login/registro
- [ ] Testes E2E de API com Supertest

## Fase 4 — Worker Letterboxd ✅
- [x] Fetchers de diário (RSS), favoritos e watchlist em `apps/worker/src/letterboxd/`
- [x] Processor `sync-profile` + endpoints `/profile/letterboxd/sync` e `/status`
- [x] Testes dos parsers com fixtures salvas

## Fase 5 — ML + embeddings ✅
- [x] FastAPI com SBERT (`all-MiniLM-L6-v2`), `POST /embed`
- [x] Workers `discover-movie` e `embed-movie`
- [x] Job `populate-tmdb` (trending + populares) via `POST /dev/tmdb/populate`
- [ ] Benchmark do índice HNSW

## Fase 6 — WebSocket Gateway + match ✅
- [x] Gateway `/match`: create, join, leave, swipe, batch, match, completed
- [x] Vetor de gosto, ponto médio, kNN no pgvector, pódio de 3, cooldown de dislike
- [x] Modos Descoberta e Limpa-Fila
- [x] Convites recuperáveis (`GET /sessions/invites`) para quem estava offline
- [x] Abandono de sessão: aviso ao parceiro ao sair e após `DISCONNECT_GRACE_MS` sem reconectar
- [x] Testes unitários do algoritmo e do gateway

## Fase 6.5 — App mobile ✅
- [x] Expo SDK 58 + Expo Router (login, home, sessão, histórico, perfil, amigos)
- [x] Descoberta automática do host da API pelo dev server do Expo
- [x] Seed idempotente com dois usuários demo amigos
- [x] E2E Playwright com dois navegadores (pódio + parceiro saindo)

## Fase 7 — JustWatch + Premium gating
- [x] Onde assistir no pódio (TMDB watch providers, dados do JustWatch)
- [ ] Free tier limit em `session:create` e histórico truncado

## Fase 8 — Polimento pré-launch
- [x] CI (GitHub Actions): typecheck + testes unitários
- [ ] E2E rodando no CI (precisa do stack completo + catálogo)
- [x] OpenAPI em `/api/docs`
- [ ] Logs estruturados (pino) + correlation IDs
- [ ] Métricas (endpoint compatível com Prometheus)
- [ ] Deploy (API + worker + ML + Postgres/pgvector) e build web do app

---

## v2 — Pós-MVP

| Tema | Itens |
|---|---|
| **Sessões com >2 usuários** | Grupo de 3-5 amigos. Algoritmo: centroid em vez de midpoint. Pódio escala (ou vira "top N" sem limite duro). |
| **Modo Híbrido** | Combina descoberta + watchlist com peso configurável. |
| **Auth social** | Google OAuth, eventualmente Apple. |
| **Refresh tokens** | Sessões longas sem re-login. |
| **Notificações push** | "Seu amigo iniciou uma sessão", "Match disponível". |
| **Filtro de provider pré-swipe** | Premium gating: "só Netflix + Max" antes de começar. |
| **Métricas + dashboards** | Tempo até pódio, taxa de conclusão, retenção. |
| **A/B test framework** | Pra calibrar pesos do vetor de gosto. |

## v3+ — Oportunidade

- **Recomendação fora de sessão**: "filme da semana pro casal".
- **Calendário compartilhado**: marcar quando vai assistir o pódio.
- **Reviews compartilhadas pós-sessão**: nota conjunta vai pro perfil.
- **Importação de outras plataformas**: Trakt, IMDB (export), Reelgood.
- **Suporte multi-idioma da UI** (já que docs são pt-BR e código en, a UI pode começar i18n desde cedo).
