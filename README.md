# Fisioterapia — Prontuário Eletrônico

Prontuário eletrônico para um consultório de fisioterapia: cadastro de pacientes, anamnese,
evolução clínica e anexos (imagens e exames em PDF), com ficha pronta para impressão.

O sistema **está em uso no dia a dia** do consultório Odontologia e Fisioterapia Souzas, em
Sorocaba (SP). Começou como um aplicativo desktop em **Java Swing + Spring Boot** com banco
local e foi migrado para um **app web instalável (PWA)** com **Supabase**, que funciona no
computador, no tablet e no celular.

![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)
![PWA](https://img.shields.io/badge/PWA-5A0FC8?style=flat&logo=pwa&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=flat&logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat&logo=postgresql&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat&logo=vercel&logoColor=white)
![Java](https://img.shields.io/badge/Java_21-ED8B00?style=flat&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-6DB33F?style=flat&logo=springboot&logoColor=white)

---

## ✨ Funcionalidades

**Pacientes**
- Cadastro com nome, telefone, CPF, data de nascimento, endereço e condição clínica
  (artrose, escoliose, tendinite, hérnia de disco, bursite ou outra)
- **Validação de CPF** pelos dígitos verificadores, com máscara automática (`000.000.000-00`)
- CPF único por profissional e data de nascimento que não pode ser futura, conferidos
  também pelo banco
- Busca por nome que ignora acentos e maiúsculas (`joao` encontra "João")
- Idade calculada a partir da data de nascimento

**Prontuário**
- **Anamnese** com roteiro pronto: queixa principal, histórico da doença, local e tipo da dor,
  fatores de piora e melhora, histórico médico, medicamentos e estilo de vida
- Campo de **evolução** do tratamento
- **Anexos**: imagens (JPG, PNG, WebP, GIF, HEIC) e PDF, até 15 MB cada, com galeria
- **Ficha do paciente** em janela própria, pronta para **imprimir**

**Acesso**
- Login por e-mail e senha, sem cadastro aberto ao público
- **Recuperação de senha** por e-mail ("Esqueci minha senha"), com mensagem neutra que não
  revela se o e-mail está cadastrado
- **Instalável** como aplicativo (PWA) no Windows, Android e iOS

---

## 🏗️ Arquitetura

```mermaid
flowchart LR
    U["Profissional<br/>(navegador ou app instalado)"] -->|HTTPS| V["Vercel<br/>site estático (Vite + PWA)"]
    U -->|"supabase-js<br/>JWT da sessão"| A["Supabase Auth<br/>e-mail e senha"]
    U -->|"consultas<br/>filtradas por RLS"| DB[("PostgreSQL<br/>tabela pacientes")]
    U -->|"upload e links<br/>temporários"| S[("Storage<br/>bucket privado")]
```

Não existe servidor de aplicação próprio: o front-end conversa direto com o Supabase, e
**quem garante o isolamento dos dados é o banco**, por meio de Row Level Security. A chave
usada no navegador é a pública (`anon`); sem uma sessão válida, ela não lê nada.

### Modelo de dados

Uma tabela, `public.pacientes` ([migration](supabase/migrations/20261124000000_pacientes.sql)):

| Coluna | Tipo | Regra |
| :--- | :--- | :--- |
| `id` | `bigint` | identidade |
| `owner_id` | `uuid` | dono do registro; padrão `auth.uid()` |
| `nome` | `text` | obrigatório, não pode ser só espaços |
| `cpf` | `text` | 11 dígitos; **único por `owner_id`** |
| `data_nascimento` | `date` | obrigatória, `<= current_date` |
| `telefone`, `endereco`, `condicao_clinica` | `text` | opcionais |
| `anamnese`, `evolucao` | `text` | texto livre |
| `imagens` | `text[]` | caminhos dos arquivos no bucket |
| `created_at`, `updated_at` | `timestamptz` | `updated_at` mantido por trigger |

Os arquivos ficam no bucket `imagens-pacientes` no caminho
`<id do usuário>/<id do paciente>/<uuid>_<nome do arquivo>`.

---

## 🔐 Segurança e LGPD

Dados de saúde são **dados pessoais sensíveis** pela LGPD. Por isso:

| Camada | Proteção |
| :--- | :--- |
| Banco | **RLS** em todas as operações: cada profissional só lê, cria, altera e exclui os próprios pacientes (`owner_id = auth.uid()`) |
| Banco | Acesso revogado para o papel `anon`; só usuários autenticados chegam à tabela |
| Arquivos | Bucket **privado**, com políticas pela pasta do usuário; imagens abertas por **links assinados de 10 minutos** |
| Arquivos | Limite de 15 MB e lista fixa de tipos aceitos, conferidos pelo Supabase |
| Conta | Cadastro público desligado: os usuários são criados pelo administrador |
| App | O PWA guarda em cache **só o "casco"** do app (HTML, JS, CSS e ícones); nenhuma resposta do Supabase fica salva no aparelho |
| App | Todo texto exibido passa por escape de HTML, contra XSS |
| Hospedagem | Cabeçalhos `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` e `noindex` para buscadores |

---

## 📁 Estrutura

```
fisioterapia/
├── web/                     # App web atual (PWA)
│   ├── index.html           # Telas: login, recuperação de senha, cadastro, consulta
│   ├── src/main.js          # Lógica da interface, validações e chamadas ao Supabase
│   ├── src/supabase.js      # Cliente Supabase e leitura do link de recuperação de senha
│   ├── src/style.css        # Estilos, incluindo layout de impressão
│   ├── public/              # Ícones do PWA (gerados de icon.svg)
│   ├── vite.config.js       # Build e configuração do PWA (manifest e service worker)
│   └── vercel.json          # Deploy e cabeçalhos de segurança
├── supabase/migrations/     # Tabela, RLS, bucket e políticas do Storage
├── src/                     # Versão desktop original (Java Swing + Spring Boot)
├── DEPLOY.md                # Passo a passo de Supabase e Vercel
└── pom.xml                  # Build da versão desktop
```

---

## 🚀 Como rodar

### App web

Pré-requisitos: [Node.js 20+](https://nodejs.org) e um projeto no [Supabase](https://supabase.com).

1. No **SQL Editor** do Supabase, rode o script
   [`supabase/migrations/20261124000000_pacientes.sql`](supabase/migrations/20261124000000_pacientes.sql).
2. Em **Authentication → Users**, crie o usuário que vai acessar o sistema.
3. Configure e rode o app:

```bash
cd web
cp .env.example .env.local   # preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm install
npm run dev                  # http://localhost:5173
```

| Variável | Descrição |
| :--- | :--- |
| `VITE_SUPABASE_URL` | URL do projeto (Supabase → Project Settings → API) |
| `VITE_SUPABASE_ANON_KEY` | Chave pública `anon`. **Nunca** use a `service_role` no front-end |
| `VITE_PROFISSIONAL` | Nome exibido no cabeçalho e na ficha (opcional) |

Build de produção: `npm run build` (gera `web/dist/`).

O guia completo de publicação na Vercel, de configuração do e-mail de recuperação de senha
e do SMTP está em [`DEPLOY.md`](DEPLOY.md).

### Versão desktop (legado)

A versão original continua no repositório como referência. Ela abre uma janela Swing,
grava num banco H2 local e salva as imagens em `C:/fisioterapia/imagens/`.

```bash
mvn spring-boot:run
```

Requer Java 21 e ambiente gráfico (Windows).

---

## 🔄 Do desktop para a web

| | Antes (desktop) | Agora (web) |
| :--- | :--- | :--- |
| Interface | Java Swing | HTML + JavaScript (Vite), instalável como PWA |
| Onde roda | Um computador com Windows | Qualquer navegador: computador, tablet ou celular |
| Banco | H2 em arquivo local | PostgreSQL no Supabase |
| Imagens | Pasta `C:/fisioterapia/imagens/` | Supabase Storage, bucket privado |
| Acesso | Sem login | E-mail e senha, RLS por profissional |
| Instalação | Instalador Inno Setup com Java embutido | Abrir o link ou "Instalar app" no navegador |

A migração manteve as mesmas telas e o mesmo fluxo (abas **Cadastrar/Alterar** e
**Consultar**, botões **Ficha**, **Alterar**, **Imagens** e **Excluir**), para a
profissional continuar trabalhando do jeito que já conhecia.

---

## 🗺️ Próximos passos

- [ ] Testes automatizados (validação de CPF, cálculo de idade e regras de RLS)
- [ ] Histórico de evolução com data por sessão, em vez de um único campo de texto
- [ ] Exportar a ficha em PDF
- [ ] Registro de quem alterou cada prontuário e quando (auditoria)

---

## 👤 Autor

**Hernani Godinho de Souza**, desenvolvedor full stack e cirurgião-dentista.
[Portfólio](https://hernanisouza.com.br) ·
[LinkedIn](https://www.linkedin.com/in/hernani-godinho-de-souza-6a94bab) ·
[GitHub](https://github.com/hernani73)

Desenvolvido com o [Claude Code](https://claude.com/claude-code) como assistente de programação.
