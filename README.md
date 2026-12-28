# Bingo 2027

Aplicação web de cartões de bingo de atividades para grupos de amigos: todos têm as mesmas atividades, baralhadas de forma diferente em cada cartão, com ranking, histórico e gestão por convite.

**Demo:** [https://bingo2027-coral.vercel.app](https://bingo2027-coral.vercel.app)

## Funcionalidades

- **Cartões de bingo personalizados** (`3x3`, `4x4`, `5x5`) com atividades baralhadas por participante
- **Sistema de convites** com link único (revogável a qualquer momento pelo administrador)
- **Marcação e validação** de atividades com estados (*vazio*, *pendente*, *concluído*)
- **Ranking e histórico** de atividades concluídas e linhas completas
- **Painel de gestão (Admin)** para criar bingos, inscrever participantes, validar marcações, congelar cartões/células e **gerir administradores** (para trocar de admin todos os anos)
- **Página de perfil** com estatísticas pessoais, nome de exibição, emoji, bio, alteração de email/palavra-passe, eliminação de conta e **upload de avatar com compressão automática** (`512×512` WebP)
- **Autenticação** com email/palavra-passe e Google OAuth via Supabase Auth
- **Instalável no ecrã principal** (PWA manifest)

## Stack tecnológica

- **Frontend / SSR:** [TanStack Start](https://tanstack.com/start) + React 19 + TypeScript + Tailwind CSS v4
- **Build:** Vite + Nitro
- **Backend / Base de dados / Auth / Storage:** [Supabase](https://supabase.com) (Postgres com RLS)
- **Alojamento:** [Vercel](https://vercel.com)

## Correr localmente

### Pré-requisitos
- Node.js 20+ e npm
- Um projeto no [Supabase](https://supabase.com)

### 1. Instalar dependências
```bash
npm install
```

### 2. Configurar variáveis de ambiente
Cria um ficheiro `.env` na raiz do projeto com as chaves do teu projeto Supabase:

```env
VITE_SUPABASE_PROJECT_ID=o-teu-project-id
VITE_SUPABASE_URL=https://o-teu-projeto.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=a-tua-chave-publishable
```

> **Nota:** nunca uses a chave `service_role` / `secret` em variáveis `VITE_*`.

### 3. Configurar a base de dados (Supabase)
No **SQL Editor** do Supabase, executa por ordem os ficheiros em `drizzle/migrations/`:
1. `0000_bingo_2027_schema.sql`
2. `0001_scoring_lines_and_sizes.sql`
3. `0002_restrict_profile_visibility.sql`
4. `0003_members_only_and_invites.sql`

### 4. Iniciar o servidor de desenvolvimento
```bash
npm run dev
```

Abre o endereço indicado no terminal (normalmente `http://localhost:5173`).

## Comandos úteis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia o servidor de desenvolvimento |
| `npm run build` | Cria a build de produção |
| `npm run preview` | Pré-visualiza a build de produção localmente |
| `npm run test` | Corre os testes com Vitest |
| `npm run lint` | Verifica erros de ESLint |

## Deploy na Vercel

1. Importa o repositório do GitHub na [Vercel](https://vercel.com).
2. Adiciona as 3 variáveis `VITE_SUPABASE_*` em **Environment Variables**.
3. Clica em **Deploy**.
4. No Supabase, vai a **Authentication → URL Configuration** e adiciona o domínio da Vercel em **Site URL** e **Redirect URLs** (`https://<teu-dominio>.vercel.app/**`).

## Segurança

- Todas as tabelas públicas têm **Row Level Security (RLS)** ativado.
- Apenas administradores podem criar/editar bingos, validar marcações e gerir outros administradores.
- O bucket `avatars` no Storage isola os ficheiros por utilizador (`<user_id>/avatar.*`).
- Headers de segurança HTTP configurados em `vercel.json`.
