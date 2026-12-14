import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './style.css';
import { supabase, BUCKET, linkRecuperacao } from './supabase.js';
import {
  conferirNascimento,
  dataBr,
  descreverMedicamento,
  esc,
  formatarCpf,
  hojeIso,
  idade,
  iniciais,
  isCpfValido,
  limparMedicamentos,
  mascararCpf,
  mascararData,
  mascararTelefone,
  normalizar,
  soDigitos,
} from './util.js';
import { casarFotos, lerExportacao, separarNovos } from './importar.js';

const PROFISSIONAL =
  import.meta.env.VITE_PROFISSIONAL || 'Dra. Flávia Alessandra Kaneziro Godinho de Souza';

// Os remédios agora têm seção própria; a anamnese não pede mais a lista.
const ANAMNESE_MODELO =
  '1. QUEIXA PRINCIPAL:\n\n2. HISTÓRICO DA DOENÇA:\n\n3. LOCAL E TIPO DA DOR:\n\n' +
  '4. FATORES DE PIORA/MELHORA:\n\n5. HISTÓRICO MÉDICO:\n\n6. ESTILO DE VIDA:';

const $ = (sel) => document.querySelector(sel);

// ---------------------------------------------------------------- estado
let usuario = null;
let pacientes = [];
let selecionadoId = null;    // paciente aberto na ficha
let idEmEdicao = null;       // null = cadastro novo
let imagensSalvas = [];      // caminhos já no storage do paciente em edição
let imagensRemover = [];     // caminhos salvos marcados para exclusão
let arquivosNovos = [];      // File[] ainda não enviados
let remedios = [];           // linhas do formulário { nome, dose, uso }

// ---------------------------------------------------------------- utilidades
function toast(msg, erro = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.toggle('erro-toast', erro);
  t.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.add('hidden'), 3500);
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
    mostrarTela('inicio');
    await carregarPacientes();
  } else {
    pacientes = [];
    selecionadoId = null;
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

// ---------------------------------------------------------------- telas
// inicio | ficha | form. No celular a lista some quando há uma ficha ou formulário aberto.
function mostrarTela(qual) {
  $('#tela-inicio').classList.toggle('hidden', qual !== 'inicio');
  $('#tela-ficha').classList.toggle('hidden', qual !== 'ficha');
  $('#form-paciente').classList.toggle('hidden', qual !== 'form');
  $('#view-app').dataset.tela = qual;
}

document.querySelectorAll('[data-voltar]').forEach((b) =>
  b.addEventListener('click', () => {
    if (idEmEdicao != null && pacientes.some((p) => p.id === idEmEdicao)) abrirFicha(idEmEdicao);
    else voltarParaLista();
  }));

function voltarParaLista() {
  selecionadoId = null;
  renderLista();
  mostrarTela('inicio');
}

// ---------------------------------------------------------------- lista
async function carregarPacientes() {
  if (!usuario) return;
  const { data, error } = await supabase.from('pacientes').select('*').order('nome');
  if (error) return toast(`Erro ao carregar pacientes: ${error.message}`, true);
  pacientes = data;
  renderLista();
}

function linhaResumo(p) {
  const partes = [];
  if (p.data_nascimento) partes.push(`${idade(p.data_nascimento)} anos`);
  if (p.telefone) partes.push(esc(p.telefone));
  return partes.map((x) => `<span>${x}</span>`).join('');
}

function renderLista() {
  const termo = normalizar($('#input-busca').value.trim());
  const lista = termo ? pacientes.filter((p) => normalizar(p.nome).includes(termo)) : pacientes;
  $('#lista-pacientes').innerHTML = lista.map((p) => `
    <li>
      <button type="button" class="item-paciente${p.id === selecionadoId ? ' ativo' : ''}" data-id="${p.id}">
        <span class="monograma" aria-hidden="true">${esc(iniciais(p.nome))}</span>
        <span class="item-texto">
          <span class="item-nome">${esc(p.nome)}</span>
          <span class="item-meta">${linhaResumo(p)}</span>
        </span>
      </button>
    </li>`).join('');
  $('#consulta-vazia').classList.toggle('hidden', lista.length > 0);
  $('#contagem').textContent = pacientes.length === 1 ? '1 paciente' : `${pacientes.length} pacientes`;
}

$('#input-busca').addEventListener('input', renderLista);
$('#lista-pacientes').addEventListener('click', (e) => {
  const b = e.target.closest('[data-id]');
  if (b) abrirFicha(Number(b.dataset.id));
});
$('#btn-novo').addEventListener('click', () => novoPaciente());

// ---------------------------------------------------------------- ficha (leitura)
function bloco(titulo, conteudo, classe = '') {
  return `<section class="ficha-secao ${classe}"><h3>${titulo}</h3>${conteudo}</section>`;
}

function textoLongo(v) {
  return v && v.trim() ? `<div class="texto-longo">${esc(v)}</div>` : '<p class="nada">Nada registrado.</p>';
}

function abrirFicha(id) {
  const p = pacientes.find((x) => x.id === id);
  if (!p) return voltarParaLista();
  selecionadoId = id;
  idEmEdicao = null;
  renderLista();

  const meds = limparMedicamentos(p.medicamentos);
  const dados = [
    ['Nascimento', p.data_nascimento ? `${dataBr(p.data_nascimento)}, ${idade(p.data_nascimento)} anos` : ''],
    ['Telefone', p.telefone],
    ['CPF', p.cpf ? formatarCpf(p.cpf) : ''],
    ['Endereço', p.endereco],
  ];
  const qtdAnexos = (p.imagens || []).length;

  $('#tela-ficha').innerHTML = `
    <div class="ficha-acoes">
      <button type="button" class="voltar discreto" id="ficha-voltar">Voltar</button>
      <span class="espaco"></span>
      <button type="button" class="secundario" id="ficha-imprimir">Imprimir</button>
      <button type="button" class="primario" id="ficha-editar">Editar</button>
    </div>

    <header class="ficha-cabeca">
      <span class="monograma grande" aria-hidden="true">${esc(iniciais(p.nome))}</span>
      <div>
        <h2>${esc(p.nome)}</h2>
        <p class="ficha-condicao">${esc(p.condicao_clinica || 'Condição não informada')}</p>
      </div>
    </header>

    ${bloco('Dados pessoais', `<dl class="dados">${dados.map(([r, v]) =>
      `<div><dt>${r}</dt><dd>${v ? esc(v) : '<span class="nada">Não informado</span>'}</dd></div>`).join('')}</dl>`)}

    ${bloco('Remédios em uso', meds.length
      ? `<ul class="lista-remedios">${meds.map((m) => `<li><strong>${esc(m.nome || 'Remédio sem nome')}</strong>${
          m.dose ? `<span>${esc(m.dose)}</span>` : ''}${m.uso ? `<span>${esc(m.uso)}</span>` : ''}</li>`).join('')}</ul>`
      : '<p class="nada">Nenhum remédio informado.</p>')}

    ${bloco('Anamnese', textoLongo(p.anamnese))}
    ${bloco('Evolução do tratamento', textoLongo(p.evolucao))}
    ${bloco(`Anexos${qtdAnexos ? ` (${qtdAnexos})` : ''}`, qtdAnexos
      ? '<div id="ficha-galeria" class="galeria"><p class="nada">Carregando...</p></div>'
      : '<p class="nada">Nenhum anexo.</p>', 'nao-imprime')}

    <footer class="ficha-rodape">
      <span>Profissional responsável: ${esc(PROFISSIONAL)}</span>
      <button type="button" class="perigo pequeno" id="ficha-excluir">Excluir paciente</button>
    </footer>`;

  $('#ficha-voltar').onclick = voltarParaLista;
  $('#ficha-imprimir').onclick = () => window.print();
  $('#ficha-editar').onclick = () => editar(p);
  $('#ficha-excluir').onclick = () => excluir(p);
  mostrarTela('ficha');
  window.scrollTo({ top: 0 });
  if (qtdAnexos) carregarGaleria(p);
}

async function carregarGaleria(p) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(p.imagens, 60 * 10);
  const alvo = $('#ficha-galeria');
  if (!alvo || selecionadoId !== p.id) return;
  if (error) {
    alvo.innerHTML = `<p class="nada">Não foi possível carregar os anexos: ${esc(error.message)}</p>`;
    return;
  }
  alvo.innerHTML = data.map((d) => {
    if (!d.signedUrl) return '';
    const nome = esc(nomeExibicao(d.path));
    const ehPdf = d.path.toLowerCase().endsWith('.pdf');
    return `<a href="${esc(d.signedUrl)}" target="_blank" rel="noopener" title="${nome}">
      ${ehPdf ? `<span class="arquivo-pdf">PDF<small>${nome}</small></span>` : `<img src="${esc(d.signedUrl)}" alt="${nome}" loading="lazy" />`}
    </a>`;
  }).join('');
}

// ---------------------------------------------------------------- formulário
const form = $('#form-paciente');

form.data_nascimento.addEventListener('input', () => {
  form.data_nascimento.value = mascararData(form.data_nascimento.value);
  mostrarIdadeViva();
});
form.telefone.addEventListener('input', () => (form.telefone.value = mascararTelefone(form.telefone.value)));
form.cpf.addEventListener('input', () => (form.cpf.value = mascararCpf(form.cpf.value)));

function mostrarIdadeViva() {
  const r = conferirNascimento(form.data_nascimento.value);
  $('#idade-viva').textContent = r.iso ? `${idade(r.iso)} anos` : '';
}

// Remédios: uma linha por remédio, com nome, dose e como toma.
function renderRemedios() {
  const lista = $('#lista-remedios');
  lista.innerHTML = remedios.map((m, i) => `
    <div class="remedio" data-i="${i}">
      <label>Remédio<input data-campo="nome" value="${esc(m.nome)}" placeholder="Ex.: Losartana" autocomplete="off" /></label>
      <label>Dose<input data-campo="dose" value="${esc(m.dose)}" placeholder="Ex.: 50 mg" autocomplete="off" /></label>
      <label>Como toma<input data-campo="uso" value="${esc(m.uso)}" placeholder="Ex.: 1 vez ao dia, de manhã" autocomplete="off" /></label>
      <button type="button" class="remover" data-remover="${i}" title="Tirar este remédio" aria-label="Tirar este remédio">✕</button>
    </div>`).join('');
  $('#remedios-vazio').classList.toggle('hidden', remedios.length > 0);
}

$('#lista-remedios').addEventListener('input', (e) => {
  const linha = e.target.closest('[data-i]');
  if (linha && e.target.dataset.campo) remedios[Number(linha.dataset.i)][e.target.dataset.campo] = e.target.value;
});
$('#lista-remedios').addEventListener('click', (e) => {
  const b = e.target.closest('[data-remover]');
  if (!b) return;
  remedios.splice(Number(b.dataset.remover), 1);
  renderRemedios();
});
$('#btn-add-remedio').addEventListener('click', () => {
  remedios.push({ nome: '', dose: '', uso: '' });
  renderRemedios();
  $('#lista-remedios .remedio:last-child input')?.focus();
});

function renderAnexos() {
  const ul = $('#lista-anexos');
  ul.innerHTML = '';
  imagensSalvas.forEach((caminho) => {
    if (imagensRemover.includes(caminho)) return;
    const li = document.createElement('li');
    li.className = 'salvo';
    li.innerHTML = `${esc(nomeExibicao(caminho))} <button type="button" title="Remover" aria-label="Remover anexo">✕</button>`;
    li.querySelector('button').onclick = () => { imagensRemover.push(caminho); renderAnexos(); };
    ul.appendChild(li);
  });
  arquivosNovos.forEach((arq, i) => {
    const li = document.createElement('li');
    li.innerHTML = `${esc(arq.name)} <em>novo</em> <button type="button" title="Remover" aria-label="Remover anexo">✕</button>`;
    li.querySelector('button').onclick = () => { arquivosNovos.splice(i, 1); renderAnexos(); };
    ul.appendChild(li);
  });
}

$('#input-imagens').addEventListener('change', (e) => {
  for (const arq of e.target.files) {
    if (arq.size > 15 * 1024 * 1024) { toast(`"${arq.name}" passa de 15 MB.`, true); continue; }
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
  remedios = [];
  $('#idade-viva').textContent = '';
  renderRemedios();
  renderAnexos();
}

function novoPaciente() {
  limparFormulario();
  selecionadoId = null;
  renderLista();
  $('#form-titulo').textContent = 'Novo paciente';
  $('#btn-salvar').textContent = 'Salvar paciente';
  mostrarTela('form');
  window.scrollTo({ top: 0 });
  form.nome.focus();
}

function editar(p) {
  limparFormulario();
  idEmEdicao = p.id;
  form.nome.value = p.nome || '';
  form.telefone.value = mascararTelefone(p.telefone || '') || p.telefone || '';
  form.cpf.value = p.cpf ? formatarCpf(p.cpf) : '';
  form.data_nascimento.value = dataBr(p.data_nascimento);
  form.endereco.value = p.endereco || '';
  form.condicao_clinica.value = p.condicao_clinica || 'Outra';
  form.anamnese.value = p.anamnese || '';
  form.evolucao.value = p.evolucao || '';
  remedios = limparMedicamentos(p.medicamentos);
  imagensSalvas = [...(p.imagens || [])];
  mostrarIdadeViva();
  renderRemedios();
  renderAnexos();
  $('#form-titulo').textContent = `Editar ${p.nome}`;
  $('#btn-salvar').textContent = 'Salvar alterações';
  mostrarTela('form');
  window.scrollTo({ top: 0 });
}

function validar() {
  if (!form.nome.value.trim()) return { erro: 'Escreva o nome do paciente.', campo: form.nome };
  const nasc = conferirNascimento(form.data_nascimento.value);
  if (nasc.erro) return { erro: nasc.erro, campo: form.data_nascimento };
  const cpf = soDigitos(form.cpf.value);
  if (cpf && !isCpfValido(cpf)) {
    return { erro: 'Este CPF não é válido. Confira os números ou deixe em branco.', campo: form.cpf };
  }
  return { nascimento: nasc.iso, cpf: cpf || null };
}

async function enviarArquivos(pacienteId, arquivos) {
  const caminhos = [];
  for (const arq of arquivos) {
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
  const v = validar();
  if (v.erro) {
    toast(v.erro, true);
    v.campo.focus();
    return;
  }

  const btn = $('#btn-salvar');
  btn.disabled = true;
  try {
    const dados = {
      nome: form.nome.value.trim(),
      telefone: form.telefone.value.trim(),
      cpf: v.cpf,
      data_nascimento: v.nascimento,
      endereco: form.endereco.value.trim(),
      condicao_clinica: form.condicao_clinica.value,
      medicamentos: limparMedicamentos(remedios),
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
      const novos = await enviarArquivos(id, arquivosNovos);
      const imagens = imagensSalvas.filter((c) => !imagensRemover.includes(c)).concat(novos);
      const { error } = await supabase.from('pacientes').update({ imagens }).eq('id', id);
      if (error) throw error;
      if (imagensRemover.length) await supabase.storage.from(BUCKET).remove(imagensRemover);
    }

    await carregarPacientes();
    abrirFicha(id);
    toast('Paciente salvo.');
  } catch (err) {
    const msg = err?.code === '23505'
      ? 'Já existe um paciente cadastrado com este CPF.'
      : `Não foi possível salvar: ${err?.message || err}`;
    toast(msg, true);
  } finally {
    btn.disabled = false;
  }
});

async function excluir(p) {
  if (!confirm(`Excluir o paciente "${p.nome}"? A ficha e os anexos serão apagados e não dá para desfazer.`)) return;
  const { error } = await supabase.from('pacientes').delete().eq('id', p.id);
  if (error) return toast(`Não foi possível excluir: ${error.message}`, true);
  if (p.imagens?.length) await supabase.storage.from(BUCKET).remove(p.imagens);
  await carregarPacientes();
  voltarParaLista();
  toast('Paciente excluído.');
}

// ---------------------------------------------------------------- importar do aplicativo antigo
const dlgImp = $('#dlg-importar');
let impNovos = [];
let impFotos = new Map();

function resetImportacao() {
  impNovos = [];
  impFotos = new Map();
  $('#imp-arquivo').value = '';
  $('#imp-pasta').value = '';
  $('#imp-resumo').textContent = '';
  $('#imp-fotos').textContent = '';
  $('#imp-avisos').innerHTML = '';
  $('#imp-progresso').textContent = '';
  $('#imp-ok').disabled = true;
  $('#imp-ok').textContent = 'Importar';
}

$('#btn-importar').addEventListener('click', () => { resetImportacao(); dlgImp.showModal(); });
dlgImp.querySelectorAll('[data-fechar]').forEach((b) => b.addEventListener('click', () => dlgImp.close()));

function fotosCitadas() {
  return [...new Set(impNovos.flatMap((p) => p.imagens))];
}

function atualizarResumoFotos() {
  const citadas = fotosCitadas();
  if (!citadas.length) { $('#imp-fotos').textContent = 'Os pacientes do arquivo não têm fotos.'; return; }
  if (!impFotos.size) { $('#imp-fotos').textContent = `${citadas.length} foto(s) citadas. Escolha a pasta para trazê-las junto.`; return; }
  const achadas = citadas.filter((n) => impFotos.has(n)).length;
  $('#imp-fotos').textContent = `${achadas} de ${citadas.length} foto(s) encontradas na pasta.`;
}

$('#imp-arquivo').addEventListener('change', async (e) => {
  const arq = e.target.files[0];
  if (!arq) return;
  try {
    const { pacientes: lidos, avisos } = lerExportacao(await arq.text(), hojeIso());
    const { novos, repetidos } = separarNovos(lidos, pacientes);
    impNovos = novos;
    $('#imp-resumo').textContent =
      `${lidos.length} paciente(s) no arquivo: ${novos.length} para importar` +
      (repetidos.length ? ` e ${repetidos.length} que já estão cadastrados (serão pulados).` : '.');
    $('#imp-avisos').innerHTML = avisos.slice(0, 30).map((a) => `<li>${esc(a)}</li>`).join('') +
      (avisos.length > 30 ? `<li>e mais ${avisos.length - 30} aviso(s).</li>` : '');
    $('#imp-ok').disabled = novos.length === 0;
    $('#imp-ok').textContent = novos.length ? `Importar ${novos.length} paciente(s)` : 'Nada novo para importar';
    atualizarResumoFotos();
  } catch (err) {
    impNovos = [];
    $('#imp-resumo').textContent = err.message;
    $('#imp-ok').disabled = true;
  }
});

$('#imp-pasta').addEventListener('change', (e) => {
  const { achados } = casarFotos(fotosCitadas(), [...e.target.files]);
  impFotos = achados;
  atualizarResumoFotos();
});

$('#imp-ok').addEventListener('click', async () => {
  const btn = $('#imp-ok');
  btn.disabled = true;
  let ok = 0;
  const falhas = [];
  for (const [i, p] of impNovos.entries()) {
    $('#imp-progresso').textContent = `Importando ${i + 1} de ${impNovos.length}: ${p.nome}`;
    try {
      const { data, error } = await supabase.from('pacientes').insert({
        nome: p.nome,
        telefone: p.telefone,
        cpf: p.cpf,
        data_nascimento: p.data_nascimento,
        endereco: p.endereco,
        condicao_clinica: p.condicao_clinica,
        anamnese: p.anamnese,
        evolucao: p.evolucao,
        medicamentos: [],
      }).select('id').single();
      if (error) throw error;
      const arquivos = p.imagens.map((n) => impFotos.get(n)).filter(Boolean);
      if (arquivos.length) {
        const caminhos = await enviarArquivos(data.id, arquivos);
        const { error: e2 } = await supabase.from('pacientes').update({ imagens: caminhos }).eq('id', data.id);
        if (e2) throw e2;
      }
      ok++;
    } catch (err) {
      falhas.push(`${p.nome}: ${err?.code === '23505' ? 'CPF já cadastrado' : err?.message || err}`);
    }
  }
  await carregarPacientes();
  $('#imp-progresso').textContent = `Pronto: ${ok} paciente(s) importado(s).` + (falhas.length ? ` ${falhas.length} não entraram.` : '');
  $('#imp-avisos').innerHTML = falhas.map((f) => `<li>${esc(f)}</li>`).join('');
  btn.textContent = 'Importado';
  toast(`${ok} paciente(s) importado(s).`);
});
