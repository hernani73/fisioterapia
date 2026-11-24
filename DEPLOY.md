# Fisioterapia Online — Supabase + Vercel

A versão online fica em `web/` (HTML + JavaScript com Vite). Ela fala direto com o Supabase:

| Antes (desktop)                 | Agora (online)                                  |
|---------------------------------|-------------------------------------------------|
| Java Swing + Spring Boot        | Página web (`web/`), hospedada na Vercel        |
| Banco H2 local                  | PostgreSQL do Supabase (tabela `pacientes`)     |
| Imagens em `C:/fisioterapia/`   | Supabase Storage (bucket privado `imagens-pacientes`) |
| Sem login                       | Login por e-mail/senha (Supabase Auth) + RLS    |

O código Java original continua no repositório e não foi alterado.

## 1. Criar o projeto no Supabase

1. Em <https://supabase.com>, crie um projeto. Escolha a região **South America (São Paulo)**.
2. Abra **SQL Editor**, cole o conteúdo de
   [`supabase/migrations/20261124000000_pacientes.sql`](supabase/migrations/20261124000000_pacientes.sql) e clique em **Run**.
   Esse script cria a tabela, as regras de segurança (RLS) e o bucket de imagens.
3. **Authentication → Sign In / Providers**: **desative "Allow new users to sign up"**. Isso impede que estranhos criem conta.
4. **Authentication → Users → Add user → Create new user**: crie o usuário da profissional (e-mail + senha) e marque *Auto Confirm User*.
5. **Project Settings → API**: copie a **Project URL** e a chave **anon / publishable**.
   > Nunca use a chave `service_role` no frontend.

## 2. Rodar localmente (opcional)

```powershell
cd web
copy .env.example .env.local   # edite com a URL e a anon key
npm install
npm run dev                    # http://localhost:5173
```

## 3. Deploy na Vercel

1. O código está no GitHub em <https://github.com/hernani73/fisioterapia> (branch `main`). O `.gitignore` impede o envio de `.env.local`, do banco local `db/` e do instalador desktop `Deploy-fisioterapia/`.
2. Em <https://vercel.com/new>, entre com a conta do GitHub e importe o repositório **hernani73/fisioterapia**. Defina o **Root Directory** como `web` (a Vercel costuma detectar isso sozinha). O `web/vercel.json` configura o Vite e os headers de segurança. Cada push na `main` gera um novo deploy automaticamente.
3. Em **Environment Variables**, adicione:
   - `VITE_SUPABASE_URL` = Project URL
   - `VITE_SUPABASE_ANON_KEY` = anon key
   - `VITE_PROFISSIONAL` = nome exibido no cabeçalho (opcional)
4. Clique em **Deploy**.
5. No Supabase, em **Authentication → URL Configuration**, defina o **Site URL** como a URL gerada pela Vercel.

Pela CLI, como alternativa:

```powershell
npm i -g vercel
vercel           # primeira vez: vincula o projeto
vercel --prod
```

## Recuperação de senha ("Esqueci minha senha")

A tela de login tem o link **Esqueci minha senha**. Ele envia por e-mail um link que abre a tela **Cadastrar nova senha**. Para funcionar:

1. **Authentication → URL Configuration**
   - **Site URL**: `https://web-5k2p.vercel.app`
   - **Redirect URLs**: adicione `https://web-5k2p.vercel.app/**` e, para testes locais, `http://localhost:5173/**`
2. **Envio de e-mails**: o servidor de e-mail padrão do Supabase só envia para membros da equipe do projeto e tem limite de poucos e-mails por hora. Para enviar a qualquer usuário, configure um SMTP próprio em **Project Settings → Authentication → SMTP Settings** (ex.: Resend, Brevo, Gmail com senha de app).
3. (Opcional) **Authentication → Emails → Reset Password**: traduza o modelo do e-mail para português.

## Segurança

- Os dados de pacientes são dados de saúde (LGPD, dado sensível). A RLS garante que cada usuário logado só veja os próprios pacientes, e as imagens ficam num bucket **privado**, acessadas por links temporários de 10 minutos.
- O CPF é único por usuário. A validação dos dígitos é feita no navegador, e o banco confere o formato e a data de nascimento.
- A página manda `noindex` para não ser indexada por buscadores.
