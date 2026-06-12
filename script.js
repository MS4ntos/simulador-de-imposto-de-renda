/* ═══════════════════════════════════════════════════════════
   PREVIR — script.js
   Lógica completa: IR PF/PJ, Upload de documentos, Paywall
═══════════════════════════════════════════════════════════ */

'use strict';

// ──────────────────────────────────────────────────────────
// ESTADO GLOBAL
// ──────────────────────────────────────────────────────────
const State = {
  tipo: 'pf',
  regime: 'simples',
  isPremium: false,
  planoSelecionado: 'anual',
  documentoAtivo: null,     // qual tipo de doc está sendo adicionado
  arquivos: [],             // { id, nome, tipo, tamanho, tipoDoc }
};

const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

// ──────────────────────────────────────────────────────────
// INICIALIZAÇÃO
// ──────────────────────────────────────────────────────────
function init() {
  buildMesesGrid('meses-pf', 'pf-mes', 'calcIRPF');
  setRegime('simples');
  document.getElementById('plan-anual').classList.add('selected');
}

function buildMesesGrid(containerId, prefix, callbackName) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = '';
  MESES.forEach((mes, i) => {
    const div = document.createElement('div');
    div.className = 'form-group';
    div.innerHTML = `
      <label>${mes}</label>
      <div class="input-money">
        <span>R$</span>
        <input type="number" id="${prefix}-${i}" placeholder="0" min="0" oninput="${callbackName}()" />
      </div>`;
    container.appendChild(div);
  });
}

// ──────────────────────────────────────────────────────────
// TIPO PF / PJ
// ──────────────────────────────────────────────────────────
function setTipo(tipo) {
  State.tipo = tipo;
  document.getElementById('btn-pf').classList.toggle('active', tipo === 'pf');
  document.getElementById('btn-pj').classList.toggle('active', tipo === 'pj');
  document.getElementById('form-pf').classList.toggle('show', tipo === 'pf');
  document.getElementById('form-pj').classList.toggle('show', tipo === 'pj');
  hideResultado();
}

// ──────────────────────────────────────────────────────────
// REGIME PJ
// ──────────────────────────────────────────────────────────
function setRegime(regime) {
  State.regime = regime;
  ['simples', 'presumido', 'real'].forEach(r => {
    document.getElementById(`tab-${r}`).classList.toggle('active', r === regime);
    document.getElementById(`form-${r}`).style.display = r === regime ? 'block' : 'none';
  });
  hideResultado();
}

// ──────────────────────────────────────────────────────────
// TOGGLE MESES PF
// ──────────────────────────────────────────────────────────
function toggleMesesPF() {
  const freq = document.getElementById('pf-frequencia').value;
  const showSimples = freq !== 'meses';
  document.getElementById('pf-renda-simples').style.display = showSimples ? 'block' : 'none';
  document.getElementById('pf-meses-wrap').style.display   = freq === 'meses' ? 'block' : 'none';
  document.getElementById('pf-renda-label').textContent =
    freq === 'mensal' ? 'Renda mensal (R$)' : 'Renda bruta anual (R$)';
  calcIRPF();
}

// ──────────────────────────────────────────────────────────
// UTILITÁRIOS
// ──────────────────────────────────────────────────────────
function fmtBRL(v) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function getVal(id) {
  const el = document.getElementById(id);
  return el ? (parseFloat(el.value) || 0) : 0;
}

function getSomaMeses(prefix) {
  return Array.from({ length: 12 }, (_, i) => getVal(`${prefix}-${i}`))
    .reduce((acc, v) => acc + v, 0);
}

function hideResultado() {
  document.getElementById('resultado-box').classList.remove('active');
}

function showResultado() {
  document.getElementById('resultado-box').classList.add('active');
}

// ──────────────────────────────────────────────────────────
// TABELA IRPF 2024 (anual)
// ──────────────────────────────────────────────────────────
const TABELA_IRPF = [
  { ate: 24511.92,  aliq: 0,    deducao: 0 },
  { ate: 33919.80,  aliq: 7.5,  deducao: 1838.39 },
  { ate: 45012.60,  aliq: 15,   deducao: 4382.38 },
  { ate: 55976.16,  aliq: 22.5, deducao: 7786.02 },
  { ate: Infinity,  aliq: 27.5, deducao: 10588.06 },
];

const DEDUCAO_DEPENDENTE  = 2275.08;
const DEDUCAO_EDUC_MAX    = 3561.50;
const CORES_FAIXAS        = ['#2ea043','#388bfd','#d29922','#f0883e','#f85149'];

function calcIRPF() {
  const freq = document.getElementById('pf-frequencia').value;
  let rendaBruta = 0;

  if (freq === 'meses')   rendaBruta = getSomaMeses('pf-mes');
  else if (freq === 'mensal') rendaBruta = getVal('pf-renda') * 12;
  else rendaBruta = getVal('pf-renda');

  if (rendaBruta <= 0) { hideResultado(); return; }

  const dep       = Math.max(0, Math.min(20, getVal('pf-dependentes')));
  const inss      = getVal('pf-inss');
  const saude     = getVal('pf-saude');
  const educacao  = Math.min(getVal('pf-educacao'), DEDUCAO_EDUC_MAX);
  const prevPri   = getVal('pf-previdencia');
  const outras    = getVal('pf-outras');

  const totalDeducoes = inss + saude + educacao + prevPri + outras + (dep * DEDUCAO_DEPENDENTE);
  const baseCalculo   = Math.max(0, rendaBruta - totalDeducoes);

  let faixa = TABELA_IRPF[0];
  for (const f of TABELA_IRPF) { if (baseCalculo <= f.ate) { faixa = f; break; } }
  const ir = Math.max(0, baseCalculo * (faixa.aliq / 100) - faixa.deducao);
  const aliqEfetiva = rendaBruta > 0 ? (ir / rendaBruta * 100) : 0;

  // distribuição por faixa
  const limites = [0, 24511.92, 33919.80, 45012.60, 55976.16];
  const aliqsFx = [0, 7.5, 15, 22.5, 27.5];
  const impFx   = [0, 0, 0, 0, 0];
  for (let i = limites.length - 1; i >= 0; i--) {
    if (baseCalculo > limites[i]) {
      const top = i < limites.length - 1 ? limites[i + 1] : baseCalculo;
      impFx[i] = (Math.min(baseCalculo, top) - limites[i]) * (aliqsFx[i] / 100);
    }
  }

  showResultado();
  document.getElementById('resultado-card-title').textContent = 'Previsão de IR — Pessoa Física';
  document.getElementById('res-label').textContent    = 'Imposto de Renda estimado (IRPF)';
  document.getElementById('res-valor').textContent    = fmtBRL(ir);
  document.getElementById('res-aliquota').innerHTML   = `Alíquota efetiva: <strong>${aliqEfetiva.toFixed(2)}%</strong>`;

  renderBreakdown([
    { label: 'Renda bruta (ano)',        val: fmtBRL(rendaBruta),              cls: '' },
    { label: 'Deduções totais',          val: `- ${fmtBRL(totalDeducoes)}`,    cls: 'warning' },
    { label: 'Base de cálculo',          val: fmtBRL(baseCalculo),             cls: '' },
    { label: 'IRPF devido',              val: fmtBRL(ir),                      cls: 'danger' },
    { label: 'Renda líquida estimada',   val: fmtBRL(rendaBruta - ir),         cls: 'success' },
  ]);

  renderProgress(aliqEfetiva, aliqEfetiva * 3.5);

  const faixaNomes = ['Isento', '7,5%', '15%', '22,5%', '27,5%'];
  const faixasItems = impFx.map((v, i) => ({
    label: faixaNomes[i], valor: v, pct: ir > 0 ? (v / ir * 100) : 0, cor: CORES_FAIXAS[i]
  }));
  renderFaixas(faixasItems);

  document.getElementById('res-comparativo').style.display = 'none';
}

// ──────────────────────────────────────────────────────────
// SIMPLES NACIONAL
// ──────────────────────────────────────────────────────────
const SIMPLES_TABELAS = {
  comercio:  [ [180000,4.00,0],[360000,7.30,5940],[720000,9.50,13860],[1800000,10.70,22500],[3600000,14.30,87300],[4800000,19.00,378000] ],
  industria: [ [180000,4.50,0],[360000,7.80,5940],[720000,10.00,13860],[1800000,11.20,22500],[3600000,14.70,85500],[4800000,30.00,720000] ],
  servicos3: [ [180000,6.00,0],[360000,11.20,9360],[720000,13.50,17640],[1800000,16.00,35640],[3600000,21.00,125640],[4800000,33.00,648000] ],
  servicos4: [ [180000,4.50,0],[360000,9.00,8100],[720000,10.20,12420],[1800000,14.00,39780],[3600000,22.00,183780],[4800000,33.00,828000] ],
  servicos5: [ [180000,15.50,0],[360000,18.00,4500],[720000,19.50,9900],[1800000,20.50,17100],[3600000,23.00,62100],[4800000,30.50,540000] ],
};
const PROP_IRPJ = { comercio:0.255, industria:0.255, servicos3:0.28, servicos4:0.28, servicos5:0.28 };

function calcSimples(rbt12, atividade) {
  if (rbt12 > 4800000) return { erro: 'Acima do limite Simples Nacional (R$ 4,8M)' };
  const tab = SIMPLES_TABELAS[atividade];
  const faixa = tab.find(f => rbt12 <= f[0]) || tab[tab.length - 1];
  const aliqEf = (rbt12 * faixa[1] / 100 - faixa[2]) / rbt12 * 100;
  const das    = rbt12 * aliqEf / 100;
  const irpj   = das * (PROP_IRPJ[atividade] || 0.255);
  return { das, aliqEfetiva: aliqEf, irpj };
}

// ──────────────────────────────────────────────────────────
// LUCRO PRESUMIDO
// ──────────────────────────────────────────────────────────
const PRESUNCAO_IRPJ = { comercio:0.08, transporte:0.08, transporte_p:0.16, servicos:0.32, financeiras:0.32 };
const PRESUNCAO_CSLL = { comercio:0.12, transporte:0.12, transporte_p:0.12, servicos:0.32, financeiras:0.32 };
const LIMITE_ADICIONAL = 240000; // R$ 20k/mês × 12

function calcPresumido(receita, atividade, prolabore) {
  const baseIRPJ = receita * (PRESUNCAO_IRPJ[atividade] || 0.08);
  const baseCSLL = receita * (PRESUNCAO_CSLL[atividade] || 0.12);
  const irpj     = baseIRPJ * 0.15;
  const adicional = baseIRPJ > LIMITE_ADICIONAL ? (baseIRPJ - LIMITE_ADICIONAL) * 0.10 : 0;
  const csll     = baseCSLL * 0.09;
  const pis      = receita * 0.0065;
  const cofins   = receita * 0.03;
  const inssProLabore = prolabore * 12 * 0.11;
  const total    = irpj + adicional + csll + pis + cofins + inssProLabore;
  return { irpj, adicional, csll, pis, cofins, inssProLabore, total, baseIRPJ, baseCSLL };
}

// ──────────────────────────────────────────────────────────
// LUCRO REAL
// ──────────────────────────────────────────────────────────
function calcReal(receita, despesas, folha) {
  const lucro    = Math.max(0, receita - despesas);
  const irpj     = lucro * 0.15;
  const adicional = lucro > LIMITE_ADICIONAL ? (lucro - LIMITE_ADICIONAL) * 0.10 : 0;
  const csll     = lucro * 0.09;
  const pis      = receita * 0.0165;
  const cofins   = receita * 0.076;
  const inss     = folha * 0.20;
  const total    = irpj + adicional + csll + pis + cofins + inss;
  return { irpj, adicional, csll, pis, cofins, inss, total, lucro };
}

// ──────────────────────────────────────────────────────────
// CÁLCULO PJ
// ──────────────────────────────────────────────────────────
function calcPJ() {
  document.getElementById('res-faixas').style.display = 'none';

  if (State.regime === 'simples') {
    const fat = getVal('simples-faturamento');
    if (fat <= 0) { hideResultado(); return; }
    const ativ = document.getElementById('simples-atividade').value;
    const r = calcSimples(fat, ativ);
    if (r.erro) {
      showResultado();
      document.getElementById('res-label').textContent  = 'Fora do Simples Nacional';
      document.getElementById('res-valor').textContent  = '⚠️';
      document.getElementById('res-aliquota').innerHTML = `<strong style="color:var(--danger)">${r.erro}</strong>`;
      document.getElementById('res-breakdown').innerHTML = '';
      return;
    }
    showResultado();
    document.getElementById('resultado-card-title').textContent = 'Previsão — Simples Nacional';
    document.getElementById('res-label').textContent    = 'DAS mensal estimado';
    document.getElementById('res-valor').textContent    = fmtBRL(r.das / 12);
    document.getElementById('res-aliquota').innerHTML   = `Alíquota efetiva: <strong>${r.aliqEfetiva.toFixed(2)}%</strong>`;
    renderBreakdown([
      { label: 'Faturamento anual',              val: fmtBRL(fat),              cls: '' },
      { label: 'DAS total anual',                val: fmtBRL(r.das),            cls: 'danger' },
      { label: 'DAS mensal médio',               val: fmtBRL(r.das / 12),       cls: 'warning' },
      { label: 'IRPJ estimado (dentro do DAS)',  val: fmtBRL(r.irpj),           cls: 'danger' },
      { label: 'Faturamento líquido (após DAS)', val: fmtBRL(fat - r.das),      cls: 'success' },
    ]);
    renderProgress(r.aliqEfetiva, r.aliqEfetiva * 3);
    renderComparativoPJ(fat, ativ);

  } else if (State.regime === 'presumido') {
    const fat  = getVal('presumido-faturamento');
    if (fat <= 0) { hideResultado(); return; }
    const ativ = document.getElementById('presumido-atividade').value;
    const pro  = getVal('presumido-prolabore');
    const r    = calcPresumido(fat, ativ, pro);
    const aliqEf = fat > 0 ? (r.total / fat * 100) : 0;
    showResultado();
    document.getElementById('resultado-card-title').textContent = 'Previsão — Lucro Presumido';
    document.getElementById('res-label').textContent  = 'Carga tributária total';
    document.getElementById('res-valor').textContent  = fmtBRL(r.total);
    document.getElementById('res-aliquota').innerHTML = `Alíquota efetiva: <strong>${aliqEf.toFixed(2)}%</strong>`;
    renderBreakdown([
      { label: 'Receita bruta anual',       val: fmtBRL(fat),             cls: '' },
      { label: 'Base IRPJ (presunção)',      val: fmtBRL(r.baseIRPJ),     cls: '' },
      { label: 'IRPJ (15%)',                 val: fmtBRL(r.irpj),         cls: 'danger' },
      { label: 'Adicional IRPJ (10%)',       val: fmtBRL(r.adicional),    cls: 'danger' },
      { label: 'CSLL (9%)',                  val: fmtBRL(r.csll),         cls: 'danger' },
      { label: 'PIS (0,65%)',                val: fmtBRL(r.pis),          cls: 'warning' },
      { label: 'COFINS (3%)',                val: fmtBRL(r.cofins),       cls: 'warning' },
      { label: 'INSS pró-labore',            val: fmtBRL(r.inssProLabore),cls: 'warning' },
      { label: 'Total tributos',             val: fmtBRL(r.total),        cls: 'danger' },
      { label: 'Resultado líquido estimado', val: fmtBRL(fat - r.total),  cls: 'success' },
    ]);
    renderProgress(aliqEf, aliqEf * 2);
    document.getElementById('res-comparativo').style.display = 'none';

  } else if (State.regime === 'real') {
    const rec = getVal('real-receita');
    if (rec <= 0) { hideResultado(); return; }
    const desp = getVal('real-despesas');
    const folha = getVal('real-folha');
    const r = calcReal(rec, desp, folha);
    const aliqEf = rec > 0 ? (r.total / rec * 100) : 0;
    showResultado();
    document.getElementById('resultado-card-title').textContent = 'Previsão — Lucro Real';
    document.getElementById('res-label').textContent  = 'Carga tributária total';
    document.getElementById('res-valor').textContent  = fmtBRL(r.total);
    document.getElementById('res-aliquota').innerHTML = `Alíquota efetiva: <strong>${aliqEf.toFixed(2)}%</strong>`;
    renderBreakdown([
      { label: 'Receita bruta anual',            val: fmtBRL(rec),             cls: '' },
      { label: 'Despesas dedutíveis',            val: `- ${fmtBRL(desp)}`,     cls: 'warning' },
      { label: 'Lucro real (base IRPJ)',         val: fmtBRL(r.lucro),         cls: '' },
      { label: 'IRPJ (15%)',                     val: fmtBRL(r.irpj),          cls: 'danger' },
      { label: 'Adicional IRPJ (10%)',           val: fmtBRL(r.adicional),     cls: 'danger' },
      { label: 'CSLL (9%)',                      val: fmtBRL(r.csll),          cls: 'danger' },
      { label: 'PIS não-cumulativo (1,65%)',     val: fmtBRL(r.pis),           cls: 'warning' },
      { label: 'COFINS não-cumulativo (7,6%)',   val: fmtBRL(r.cofins),        cls: 'warning' },
      { label: 'INSS patronal (20%)',            val: fmtBRL(r.inss),          cls: 'warning' },
      { label: 'Total tributos',                 val: fmtBRL(r.total),         cls: 'danger' },
      { label: 'Resultado líquido estimado',     val: fmtBRL(rec - r.total),   cls: 'success' },
    ]);
    renderProgress(aliqEf, aliqEf * 2);
    document.getElementById('res-comparativo').style.display = 'none';
  }
}

// ──────────────────────────────────────────────────────────
// RENDER HELPERS
// ──────────────────────────────────────────────────────────
function renderBreakdown(items) {
  document.getElementById('res-breakdown').innerHTML = items
    .map(i => `
      <div class="breakdown-item">
        <span class="bi-label">${i.label}</span>
        <span class="bi-val ${i.cls}">${i.val}</span>
      </div>`)
    .join('');
}

function renderProgress(pctLabel, barWidth) {
  document.getElementById('res-progress').style.display = 'block';
  document.getElementById('res-pct-label').textContent = pctLabel.toFixed(2) + '%';
  document.getElementById('res-progress-fill').style.width = Math.min(100, barWidth) + '%';
}

function renderFaixas(items) {
  const container = document.getElementById('res-faixas');
  let html = '<div class="faixas-title">Distribuição por faixa de alíquota</div>';
  items.forEach(item => {
    if (item.valor > 0 || item.label === 'Isento') {
      html += `
        <div class="faixa-bar">
          <div class="faixa-dot" style="background:${item.cor}"></div>
          <span class="faixa-desc">${item.label}</span>
          <span class="faixa-pct">${fmtBRL(item.valor)}</span>
        </div>
        <div class="faixa-track">
          <div class="faixa-fill" style="width:${item.pct}%;background:${item.cor}"></div>
        </div>`;
    }
  });
  container.innerHTML  = html;
  container.style.display = 'block';
}

function renderComparativoPJ(fat, ativ) {
  const rS  = calcSimples(fat, ativ);
  const rP  = calcPresumido(fat, 'servicos', 0);
  const rR  = calcReal(fat, 0, 0);
  if (rS.erro) return;
  const opcoes = [
    { label: 'Simples Nacional', val: rS.das,   cor: '#2ea043' },
    { label: 'Lucro Presumido',  val: rP.total, cor: '#388bfd' },
    { label: 'Lucro Real',       val: rR.total, cor: '#d29922' },
  ];
  const melhor = opcoes.reduce((a, b) => a.val < b.val ? a : b);
  const container = document.getElementById('res-comparativo');
  container.innerHTML = '<div class="comp-title">Comparativo de regimes (mesma receita)</div>' +
    opcoes.map(o => `
      <div class="comp-item ${o.label === melhor.label ? 'melhor' : ''}">
        <div class="comp-dot" style="background:${o.cor}"></div>
        <span class="comp-label">${o.label}${o.label === melhor.label ? ' ✓ melhor' : ''}</span>
        <span class="comp-val" style="color:${o.cor}">${fmtBRL(o.val)}</span>
      </div>`).join('');
  container.style.display = 'block';
}

// ──────────────────────────────────────────────────────────
// RESET
// ──────────────────────────────────────────────────────────
function resetForm(tipo) {
  const campos = tipo === 'pf'
    ? ['pf-renda','pf-dependentes','pf-inss','pf-saude','pf-educacao','pf-previdencia','pf-outras']
    : ['simples-faturamento','presumido-faturamento','presumido-prolabore','real-receita','real-despesas','real-folha'];

  campos.forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  if (tipo === 'pf') {
    for (let i = 0; i < 12; i++) { const el = document.getElementById(`pf-mes-${i}`); if (el) el.value = ''; }
    document.getElementById('pf-frequencia').value = 'anual';
    toggleMesesPF();
  }
  hideResultado();
}

// ══════════════════════════════════════════════════════════
// SISTEMA DE DOCUMENTOS (PREMIUM)
// ══════════════════════════════════════════════════════════

const TIPO_DOC_LABELS = {
  holerite:  'Holerite',
  informe:   'Informe de Rendimentos',
  medico:    'Relatório Médico',
  educacao:  'Educação',
  inss:      'INSS / FGTS',
  outros:    'Outros',
};

const TIPO_DOC_ICONS = {
  holerite: '📄', informe: '📊', medico: '🏥',
  educacao: '🎓', inss: '🛡️', outros: '📁',
};

/**
 * Clique em card de tipo de documento.
 * Se não for premium → abre paywall.
 * Se for premium → abre seletor de arquivo para aquele tipo.
 */
function handleDocClick(tipoDoc) {
  if (!State.isPremium) {
    openPaywall();
    return;
  }
  State.documentoAtivo = tipoDoc;
  const input = document.getElementById('file-input-typed');
  input.value = '';
  input.click();
}

/** Upload via input tipado (por categoria de documento) */
function handleFileUploadTyped(event) {
  const files = Array.from(event.target.files);
  if (!files.length) return;
  files.forEach(file => adicionarArquivo(file, State.documentoAtivo));
}

/** Upload via drag & drop ou input geral */
function handleFileUpload(event) {
  const files = Array.from(event.target.files);
  files.forEach(file => adicionarArquivo(file, 'outros'));
}

function handleDrop(event) {
  event.preventDefault();
  document.getElementById('upload-drop').classList.remove('dragover');
  if (!State.isPremium) { openPaywall(); return; }
  const files = Array.from(event.dataTransfer.files);
  files.forEach(file => adicionarArquivo(file, 'outros'));
}

function adicionarArquivo(file, tipoDoc) {
  const MAX_SIZE = 10 * 1024 * 1024; // 10 MB
  const TIPOS_ACEITOS = ['application/pdf','image/png','image/jpeg','text/xml','application/xml'];

  if (file.size > MAX_SIZE) {
    showToast(`❌ "${file.name}" excede 10 MB`);
    return;
  }
  if (!TIPOS_ACEITOS.includes(file.type) && !file.name.match(/\.(pdf|png|jpg|jpeg|xml)$/i)) {
    showToast(`❌ Formato não suportado: ${file.name}`);
    return;
  }

  const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  State.arquivos.push({ id, nome: file.name, tipo: file.type, tamanho: file.size, tipoDoc });

  atualizarDocTypeCard(tipoDoc);
  renderFileList();
  showToast(`✅ "${file.name}" adicionado`);

  // Simula preenchimento automático de campos
  simularPreenchimentoAuto(tipoDoc, file.name);
}

function removerArquivo(id) {
  const arq = State.arquivos.find(a => a.id === id);
  State.arquivos = State.arquivos.filter(a => a.id !== id);
  if (arq) atualizarDocTypeCard(arq.tipoDoc);
  renderFileList();
  showToast('🗑️ Arquivo removido');
}

/** Atualiza o card de tipo de documento com o contador de arquivos */
function atualizarDocTypeCard(tipoDoc) {
  const card = document.querySelector(`[onclick="handleDocClick('${tipoDoc}')"]`);
  if (!card) return;
  const count = State.arquivos.filter(a => a.tipoDoc === tipoDoc).length;
  const lockEl = document.getElementById(`lock-${tipoDoc}`);

  // remove contador anterior
  const old = card.querySelector('.doc-file-count');
  if (old) old.remove();

  if (count > 0) {
    card.classList.add('has-file');
    const badge = document.createElement('div');
    badge.className = 'doc-file-count';
    badge.textContent = count;
    if (lockEl) lockEl.replaceWith(badge);
    else card.appendChild(badge);
  } else {
    card.classList.remove('has-file');
    if (lockEl) lockEl.style.display = 'none'; // já estava removido
  }
}

/** Renderiza lista de arquivos enviados */
function renderFileList() {
  const container = document.getElementById('file-list');
  if (!State.arquivos.length) {
    container.style.display = 'none';
    container.innerHTML = '';
    return;
  }
  container.style.display = 'block';
  container.innerHTML = State.arquivos.map(arq => `
    <div class="file-item" id="${arq.id}">
      <div class="file-item-icon">${TIPO_DOC_ICONS[arq.tipoDoc] || '📄'}</div>
      <div class="file-item-info">
        <div class="file-item-name">${arq.nome}</div>
        <div class="file-item-meta">${TIPO_DOC_LABELS[arq.tipoDoc]} · ${formatBytes(arq.tamanho)}</div>
      </div>
      <div class="file-item-tag">${TIPO_DOC_LABELS[arq.tipoDoc]}</div>
      <button class="file-item-remove" onclick="removerArquivo('${arq.id}')" title="Remover">✕</button>
    </div>`).join('');
}

/** Formata bytes de forma legível */
function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

/**
 * Simulação de preenchimento automático após upload.
 * Em produção real, aqui você chamaria uma API de OCR/parse.
 */
function simularPreenchimentoAuto(tipoDoc, nomeArquivo) {
  setTimeout(() => {
    if (tipoDoc === 'holerite') {
      showToast('📄 Holerite lido — verifique os campos de renda');
    } else if (tipoDoc === 'informe') {
      showToast('📊 Informe processado — rendimentos atualizados');
    } else if (tipoDoc === 'medico') {
      showToast('🏥 Relatório médico adicionado às deduções de saúde');
    } else if (tipoDoc === 'educacao') {
      showToast('🎓 Recibo de educação adicionado às deduções');
    } else if (tipoDoc === 'inss') {
      showToast('🛡️ Extrato INSS/FGTS processado');
    } else {
      showToast(`📁 Documento adicionado: ${nomeArquivo}`);
    }
  }, 600);
}

// ══════════════════════════════════════════════════════════
// PAYWALL
// ══════════════════════════════════════════════════════════

function openPaywall() {
  document.getElementById('paywall-modal').classList.add('open');
}

function closePaywall() {
  document.getElementById('paywall-modal').classList.remove('open');
}

function closePaywallOutside(event) {
  if (event.target === document.getElementById('paywall-modal')) closePaywall();
}

function selectPlan(plano) {
  State.planoSelecionado = plano;
  document.getElementById('plan-mensal').classList.toggle('selected', plano === 'mensal');
  document.getElementById('plan-anual').classList.toggle('selected', plano === 'anual');
}

/** Simula um pagamento e ativa o modo premium */
function simularPagamento() {
  const btn = document.getElementById('btn-assinar');
  btn.textContent = 'Processando...';
  btn.disabled = true;

  setTimeout(() => {
    ativarPremium();
    closePaywall();
    btn.textContent = 'Assinar agora';
    btn.disabled = false;
    showToast('🎉 Bem-vindo ao Premium! Funcionalidades desbloqueadas.');
  }, 1800);
}

function ativarPremium() {
  State.isPremium = true;

  // Atualiza badge do header
  const badge = document.getElementById('plan-badge');
  badge.textContent = '⭐ Premium';
  badge.classList.remove('free');
  badge.classList.add('premium');

  // Esconde botão de upgrade
  document.getElementById('btn-upgrade-header').style.display = 'none';

  // Remove overlay do paywall na seção de docs
  document.getElementById('docs-paywall-overlay').classList.add('hidden');

  // Atualiza badge de lock
  const lockBadge = document.getElementById('premium-lock-badge');
  lockBadge.textContent = '✓ Ativo';
  lockBadge.classList.add('unlocked');

  // Remove ícones de cadeado dos cards
  document.querySelectorAll('.doc-type-lock').forEach(el => {
    el.classList.add('unlocked');
  });

  // Exibe a área de upload
  document.getElementById('upload-area').style.display = 'block';
}

// ──────────────────────────────────────────────────────────
// TOAST
// ──────────────────────────────────────────────────────────
let toastTimer = null;

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
}

// ──────────────────────────────────────────────────────────
// BOOT
// ──────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', init);