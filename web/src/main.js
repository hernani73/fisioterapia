import { supabase, BUCKET, linkRecuperacao } from './supabase.js';

const PROFISSIONAL =
  import.meta.env.VITE_PROFISSIONAL || 'Dra. Flávia Alessandra Kaneziro Godinho de Souza';

const ANAMNESE_MODELO =
  '1. QUEIXA PRINCIPAL:\n\n2. HISTÓRICO DA DOENÇA:\n\n3. LOCAL E TIPO DA DOR:\n\n' +
  '4. FATORES DE PIORA/MELHORA:\n\n5. HISTÓRICO MÉDICO:\n\n6. MEDICAMENTOS:\n\n7. ESTILO DE VIDA:';

const $ = (sel) => document.querySelector(sel);

// ---------------------------------------------------------------- estado
let usuario = null;
let pacientes = [];
let idEmEdicao = null;
let imagensSalvas = [];      // caminhos já no storage do paciente em edição
let imagensRemover = [];     // caminhos salvos marcados para exclusão
let arquivosNovos = [];      // File[] ainda não enviados

// ---------------------------------------------------------------- utilidades
function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function toast(msg, erro = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.toggle('erro-toast', erro);
  t.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.add('hidden'), 3500);
}

function soDigitos(s) { return (s || '').replace(/\D/g, ''); }

function formatarCpf(cpf) {
  const d = soDigitos(cpf);
  return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : cpf;
}

export function isCpfValido(cpf) {
  const d = soDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (len) => {
    let soma = 0;
    for (let i = 0; i < len; i++) soma += Number(d[i]) * (len + 1 - i);
    const r = 11 - (soma % 11);
    return r >= 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

function idade(dataIso) {
  if (!dataIso) return null;
  const [a, m, d] = dataIso.split('-').map(Number);
  const hoje = new Date();
  let anos = hoje.getFullYear() - a;
  if (hoje.getMonth() + 1 < m || (hoje.getMonth() + 1 === m && hoje.getDate() < d)) anos--;
  return anos;
}

function dataBr(dataIso) {
  if (!dataIso) return '';
  const [a, m, d] = dataIso.split('-');
  return `${d}/${m}/${a}`;
}

function hojeIso() {
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
}

function normalizar(s) {
  return (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function nomeArquivoSeguro(nome) {
  return normalizar(nome).replace(/[^a-z0-9._-]+/g, '_').slice(-80) || 'arquivo';
}

function nomeExibicao(caminho) {
  return caminho.split('/').pop().replace(/^[0-9a-f-]{36}_/, '');
}

// ---------------------------------------------------------------- autenticação
document.querySelectorAll('[data-profissional]').forEach((el) => (el.textContent = PROFISSIONAL));

let modoRecuperacao = linkRecuperacao.ativo;

async function aplicarSessao(session) {
  usuario = session?.user ?? null;
  const recuperando = modoRecuperacao && !!usuario;
  $('#view-nova-senha').classList.toggle('hidden', !recuperando);
  $('#view-login').classList.toggle('hidden', !!usuario);
  $('#view-app').classList.toggle('hidden', !usuario || recuperando);
  if (recuperando) return;
  if (usuario) {
    $('#usuario-email').textContent = usuario.email;
    limparFormulario();
    await carregarPacientes();
  } else {
    pacientes = [];
  }
}

supabase.auth.getSession().then(({ data }) => aplicarSessao(data.session));
supabase.auth.onAuthStateChange((evento, session) => {
  if (evento === 'PASSWORD_RECOVERY') modoRecuperacao = true;
  if (['SIGNED_IN', 'SIGNED_OUT', 'PASSWORD_RECOVERY'].includes(evento)) aplicarSessao(session);
});

if (linkRecuperacao.erro) {
  $('#login-erro').textContent =
    'O link de recuperação expirou ou já foi usado. Peça um novo em "Esqueci minha senha".';
}

// ---------------------------------------------------------------- esqueci a senha
function mostrarEsqueci(sim) {
  $('#form-login').classList.toggle('hidden', sim);
  $('#form-esqueci').classList.toggle('hidden', !sim);
  $('#esqueci-msg').textContent = '';
  if (sim) $('#form-esqueci').email.value = $('#form-login').email.value;
}
$('#link-esqueci').addEventListener('click', () => mostrarEsqueci(true));
$('#link-voltar').addEventListener('click', () => mostrarEsqueci(false));

$('#form-esqueci').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button[type=submit]');
  btn.disabled = true;
  const { error } = await supabase.auth.resetPasswordForEmail(e.target.email.value.trim(), {
    redirectTo: `${location.origin}/`,
  });
  btn.disabled = false;
  // Mensagem neutra: não revela se o e-mail está cadastrado.
  $('#esqueci-msg').className = error?.status === 429 ? 'erro' : 'info';
  $('#esqueci-msg').textContent = error?.status === 429
    ? 'Muitas tentativas. Aguarde alguns minutos e tente novamente.'
    : 'Se este e-mail estiver cadastrado, você receberá um link em instantes. Verifique também o spam.';
});

$('#form-nova-senha').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const erro = $('#nova-senha-erro');
  erro.textContent = '';
  if (f.senha.value.length < 8) return (erro.textContent = 'A senha precisa ter pelo menos 8 caracteres.');
  if (f.senha.value !== f.confirmacao.value) return (erro.textContent = 'As senhas não conferem.');
  const btn = f.querySelector('button');
  btn.disabled = true;
  const { error } = await supabase.auth.updateUser({ password: f.senha.value });
  btn.disabled = false;
  if (error) {
    erro.textContent = error.code === 'same_password'
      ? 'A nova senha deve ser diferente da anterior.'
      : `Não foi possível salvar: ${error.message}`;
    return;
  }
  f.reset();
  modoRecuperacao = false;
  const { data } = await supabase.auth.getSession();
  await aplicarSessao(data.session);
  toast('Senha alterada com sucesso!');
});

$('#form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const btn = f.querySelector('button');
  btn.disabled = true;
  $('#login-erro').textContent = '';
  const { error } = await supabase.auth.signInWithPassword({
    email: f.email.value.trim(),
    password: f.senha.value,
  });
  btn.disabled = false;
  if (error) $('#login-erro').textContent = 'E-mail ou senha inválidos.';
  else f.reset();
});

$('#btn-sair').addEventListener('click', () => supabase.auth.signOut());

// ---------------------------------------------------------------- abas
function mostrarAba(nome) {
  document.querySelectorAll('.aba').forEach((b) => b.classList.toggle('ativa', b.dataset.aba === nome));
  $('#aba-cadastro').classList.toggle('hidden', nome !== 'cadastro');
  $('#aba-consulta').classList.toggle('hidden', nome !== 'consulta');
  if (nome === 'consulta') carregarPacientes();
}
document.querySelectorAll('.aba').forEach((b) => b.addEventListener('click', () => mostrarAba(b.dataset.aba)));

// ---------------------------------------------------------------- formulário
const form = $('#form-paciente');
form.data_nascimento.max = hojeIso();

form.cpf.addEventListener('input', () => {
  const d = soDigitos(form.cpf.value).slice(0, 11);
  form.cpf.value = d
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
});

function renderAnexos() {
  const ul = $('#lista-anexos');
  ul.innerHTML = '';
  imagensSalvas.forEach((caminho) => {
    if (imagensRemover.includes(caminho)) return;
    const li = document.createElement('li');
    li.className = 'salvo';
    li.innerHTML = `${esc(nomeExibicao(caminho))} <button type="button" title="Remover">✕</button>`;
    li.querySelector('button').onclick = () => { imagensRemover.push(caminho); renderAnexos(); };
    ul.appendChild(li);
  });
  arquivosNovos.forEach((arq, i) => {
    const li = document.createElement('li');
    li.innerHTML = `${esc(arq.name)} (novo) <button type="button" title="Remover">✕</button>`;
    li.querySelector('button').onclick = () => { arquivosNovos.splice(i, 1); renderAnexos(); };
    ul.appendChild(li);
  });
}

$('#input-imagens').addEventListener('change', (e) => {
  for (const arq of e.target.files) {
    if (arq.size > 15 * 1024 * 1024) { toast(`"${arq.name}" excede 15 MB.`, true); continue; }
    arquivosNovos.push(arq);
  }
  e.target.value = '';
  renderAnexos();
});

function limparFormulario() {
  form.reset();
  form.anamnese.value = ANAMNESE_MODELO;
  idEmEdicao = null;
  imagensSalvas = [];
  imagensRemover = [];
  arquivosNovos = [];
  $('#btn-salvar').textContent = 'Salvar Paciente';
  renderAnexos();
}
$('#btn-limpar').addEventListener('click', limparFormulario);

function validar() {
  if (!form.nome.value.trim()) return "O campo 'Nome Completo' é obrigatório!";
  if (!form.cpf.value.trim()) return "O campo 'CPF' é obrigatório!";
  if (!isCpfValido(form.cpf.value)) return 'O número de CPF digitado é inválido!';
  if (!form.data_nascimento.value) return "A 'Data de Nascimento' é obrigatória!";
  if (form.data_nascimento.value > hojeIso()) return 'A data de nascimento não pode ser futura!';
  return null;
}

async function enviarArquivos(pacienteId) {
  const caminhos = [];
  for (const arq of arquivosNovos) {
    const caminho = `${usuario.id}/${pacienteId}/${crypto.randomUUID()}_${nomeArquivoSeguro(arq.name)}`;
    const { error } = await supabase.storage.from(BUCKET).upload(caminho, arq, {
      contentType: arq.type || undefined,
      upsert: false,
    });
    if (error) throw new Error(`Falha ao enviar "${arq.name}": ${error.message}`);
    caminhos.push(caminho);
  }
  return caminhos;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const erro = validar();
  if (erro) return toast(erro, true);

  const btn = $('#btn-salvar');
  btn.disabled = true;
  try {
    const dados = {
      nome: form.nome.value.trim(),
      telefone: form.telefone.value.trim(),
      cpf: soDigitos(form.cpf.value),
      data_nascimento: form.data_nascimento.value,
      endereco: form.endereco.value.trim(),
      condicao_clinica: form.condicao_clinica.value,
      anamnese: form.anamnese.value,
      evolucao: form.evolucao.value,
    };

    let id = idEmEdicao;
    if (id == null) {
      const { data, error } = await supabase.from('pacientes').insert(dados).select('id').single();
      if (error) throw error;
      id = data.id;
    } else {
      const { error } = await supabase.from('pacientes').update(dados).eq('id', id);
      if (error) throw error;
    }

    if (arquivosNovos.length || imagensRemover.length) {
      const novos = await enviarArquivos(id);
      const imagens = imagensSalvas.filter((c) => !imagensRemover.includes(c)).concat(novos);
      const { error } = await supabase.from('pacientes').update({ imagens }).eq('id', id);
      if (error) throw error;
      if (imagensRemover.length) await supabase.storage.from(BUCKET).remove(imagensRemover);
    }

    limparFormulario();
    await carregarPacientes();
    toast('Paciente gravado com sucesso!');
  } catch (err) {
    const msg = err?.code === '23505'
      ? 'Já existe um paciente cadastrado com este CPF.'
      : `Erro ao processar: ${err?.message || err}`;
    toast(msg, true);
  } finally {
    btn.disabled = false;
  }
});

// ---------------------------------------------------------------- consulta
async function carregarPacientes() {
  if (!usuario) return;
  const { data, error } = await supabase.from('pacientes').select('*').order('nome');
  if (error) return toast(`Erro ao carregar pacientes: ${error.message}`, true);
  pacientes = data;
  renderTabela();
}

function renderTabela() {
  const termo = normalizar($('#input-busca').value.trim());
  const lista = termo ? pacientes.filter((p) => normalizar(p.nome).includes(termo)) : pacientes;
  const tbody = $('#tbody-pacientes');
  tbody.innerHTML = lista.map((p) => `
    <tr>
      <td>${p.id}</td>
      <td>${esc(p.nome)}</td>
      <td>${esc(formatarCpf(p.cpf))}</td>
      <td>${p.data_nascimento ? idade(p.data_nascimento) + ' anos' : 'N/I'}</td>
      <td>${esc(p.telefone)}</td>
      <td>${esc(p.condicao_clinica)}</td>
      <td>${(p.imagens || []).length} arquivo(s)</td>
      <td class="acoes">
        <button class="secundario pequeno" data-acao="ficha" data-id="${p.id}">📄 Ficha</button>
        <button class="secundario pequeno" data-acao="alterar" data-id="${p.id}">✏️ Alterar</button>
        <button class="secundario pequeno" data-acao="imagens" data-id="${p.id}">👁️ Imagens</button>
        <button class="perigo pequeno" data-acao="excluir" data-id="${p.id}">❌ Excluir</button>
      </td>
    </tr>`).join('');
  $('#consulta-vazia').classList.toggle('hidden', lista.length > 0);
}

$('#input-busca').addEventListener('input', renderTabela);

$('#tbody-pacientes').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-acao]');
  if (!btn) return;
  const p = pacientes.find((x) => x.id === Number(btn.dataset.id));
  if (!p) return;
  ({ ficha: verFicha, alterar, imagens: verImagens, excluir })[btn.dataset.acao](p);
});

function alterar(p) {
  limparFormulario();
  idEmEdicao = p.id;
  form.nome.value = p.nome || '';
  form.telefone.value = p.telefone || '';
  form.cpf.value = formatarCpf(p.cpf || '');
  form.data_nascimento.value = p.data_nascimento || '';
  form.endereco.value = p.endereco || '';
  form.condicao_clinica.value = p.condicao_clinica || 'Outra';
  form.anamnese.value = p.anamnese || '';
  form.evolucao.value = p.evolucao || '';
  imagensSalvas = [...(p.imagens || [])];
  renderAnexos();
  $('#btn-salvar').textContent = 'Confirmar Alteração 💾';
  mostrarAba('cadastro');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function excluir(p) {
  if (!confirm(`Excluir o paciente "${p.nome}"? Esta ação não pode ser desfeita.`)) return;
  const { error } = await supabase.from('pacientes').delete().eq('id', p.id);
  if (error) return toast(`Erro ao excluir: ${error.message}`, true);
  if (p.imagens?.length) await supabase.storage.from(BUCKET).remove(p.imagens);
  if (idEmEdicao === p.id) limparFormulario();
  await carregarPacientes();
  toast('Paciente excluído.');
}

// ---------------------------------------------------------------- modal
const modal = $('#modal');
$('#modal-fechar').addEventListener('click', () => modal.close());
$('#modal-imprimir').addEventListener('click', () => window.print());

function abrirModal(titulo, html) {
  $('#modal-titulo').textContent = titulo;
  $('#modal-corpo').innerHTML = html;
  modal.showModal();
}

function verFicha(p) {
  const campo = (rotulo, valor) => `<dt>${rotulo}</dt><dd>${esc(valor) || '—'}</dd>`;
  abrirModal(`Ficha - ${p.nome}`, `
    <p><strong>Profissional responsável:</strong> ${esc(PROFISSIONAL)}</p>
    <dl class="ficha">
      ${campo('ID', p.id)}
      ${campo('Nome', p.nome)}
      ${campo('CPF', formatarCpf(p.cpf))}
      ${campo('Nascimento', `${dataBr(p.data_nascimento)} (${idade(p.data_nascimento)} anos)`)}
      ${campo('Telefone', p.telefone)}
      ${campo('Endereço', p.endereco)}
      ${campo('Condição', p.condicao_clinica)}
      ${campo('Anamnese', p.anamnese)}
      ${campo('Evolução', p.evolucao)}
    </dl>`);
}

async function verImagens(p) {
  if (!p.imagens?.length) return toast('Este paciente não possui imagens anexadas.');
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(p.imagens, 60 * 10);
  if (error) return toast(`Erro ao carregar imagens: ${error.message}`, true);
  const itens = data.map((d) => {
    if (!d.signedUrl) return '';
    const nome = esc(nomeExibicao(d.path));
    const ehPdf = d.path.toLowerCase().endsWith('.pdf');
    return `<a href="${esc(d.signedUrl)}" target="_blank" rel="noopener" title="${nome}">
      ${ehPdf ? `<div class="arquivo">📄 ${nome}</div>` : `<img src="${esc(d.signedUrl)}" alt="${nome}" loading="lazy" />`}
    </a>`;
  }).join('');
  abrirModal(`Imagens - ${p.nome}`, `<div class="galeria">${itens}</div>`);
}
