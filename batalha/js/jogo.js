// Batalha na Floresta — laço principal, jogador, tanque, aliado, inimigos, chefe e telas.
import * as THREE from 'three';
import { BASE, FASES, MELHORIAS, VERSAO, PONTOS, TEMPORADA, REINICIO, MUDOU, dificuldadeDaFase, municaoDaFase, pontosDoTempo, pontosDaPontaria, estrelasDe } from './config.js';
import * as salvar from './salvar.js';
import * as som from './som.js';
import { tocar } from './som.js';
import { entrada, montarControles, lerMovimento, soltarTudo, tocaTela } from './controles.js';
import { criarMundo } from './mundo.js';
import * as instalar from './instalar.js';
import * as rank from './ranking.js';
import { criarCameraman, armarAliado, criarDrone, criarTVManRoxo, criarMaosAK, criarPunhoFechado, mat, texturaBola, texturaMira } from './modelos.js';
import { criarTanque, criarAK } from './realista.js';
import { criarSerra, criarCameramanPrivada, abrirBracoPrivada, criarDesentupidor } from './modelos2.js';
import { criarSoldado, criarTiroLaser, criarCaixaSomGigante, criarFio, geoOnda, materialOnda } from './modelos3.js';
import { criarTVManCabeca, criarMiraTorreta } from './modelos4.js';
import { criarTVManEspadachim } from './modelos5.js';
import { criarYeti } from './modelos6.js';
import { criarLoboRobo, criarUrsoRobo, animarBicho } from './lobo.js';
import { criarGiganteLanternas, criarMarcaSoco } from './modelos7.js';
import { criarClima } from './clima.js';
import { tex } from './texturas.js';

window.__cmIniciado = true;
const $ = id => document.getElementById(id);
const movel = tocaTela();
document.body.classList.toggle('computador', !movel);
$('versao').textContent = 'v' + VERSAO;

let dados = salvar.carregar();
const foiReiniciado = salvar.conferirReinicio(dados, REINICIO);      // reinício geral: todo mundo escolhe o nome de novo
salvar.conferirTemporada(dados, TEMPORADA, MUDOU);
som.configurar(dados.som);

// ---------------------------------------------------------------- renderização
dados.graficos = ['auto', 'alta', 'media', 'baixa'].includes(dados.graficos) ? dados.graficos : 'auto'; dados.mira = dados.mira || 1;
const canvas = $('tela');
// nível de gráficos: no "automático" o jogo começa no melhor que o aparelho costuma aguentar e baixa sozinho se travar
const nivelDe = g => g === 'auto' ? (movel ? 'media' : 'alta') : g;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: nivelDe(dados.graficos) !== 'baixa', powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
renderer.autoClear = false;
renderer.shadowMap.type = THREE.PCFShadowMap;

const NIVEIS = {
  alta: { pixel: movel ? 1.6 : 2, sombras: true, mapa: movel ? 1536 : 2048 },
  media: { pixel: movel ? 1.3 : 1.5, sombras: true, mapa: 1024 },
  baixa: { pixel: 1, sombras: false, mapa: 512 },
};
let nivel = 'media', razaoPixel = 1, sombrasLigadas = false;

const qualidade = movel
  ? { passoArvore: 3.8, faixaArvore: 11, chaoSeg: [44, 100], maxChamas: 40, maxDrones: 6, grama: 900, nuvens: 9, anisotropia: 4, planosArvore: 3 }
  : { passoArvore: 3.0, faixaArvore: 16, chaoSeg: [64, 140], maxChamas: 60, maxDrones: 8, grama: 2400, nuvens: 12, anisotropia: 8, planosArvore: 4 };

const cena = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 150);
camera.rotation.order = 'YXZ';
const hemi = new THREE.HemisphereLight(0xdcefff, 0x4a5a34, 1.15);
const sol = new THREE.DirectionalLight(0xfff0d2, 2.6);
const SOL_DIR = new THREE.Vector3(48, 62, 30).normalize(), EIXO_Y = new THREE.Vector3(0, 1, 0);
{ const c = sol.shadow.camera; c.left = -26; c.right = 26; c.top = 26; c.bottom = -26; c.near = 1; c.far = 140; }
sol.shadow.autoUpdate = false;            // a sombra é refeita de tantos em tantos quadros (ver o laço): pesa bem menos no celular
sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.5;
// clarão de tiro e de explosão (uma luz só, apagada quase o tempo todo)
const luzFlash = new THREE.PointLight(0xffd9a0, 0, 28, 1.6);
let flashT = 0;
function clarao(p, forca = 1, dur = 0.07) { luzFlash.position.copy(p); luzFlash.intensity = 70 * forca; flashT = dur; }
// o jogador não tem corpo na tela, mas faz sombra no chão
const sombraJog = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.85, 3, 8), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
sombraJog.castShadow = true;
cena.add(hemi, sol, sol.target, luzFlash, sombraJog);
const fixos = new Set([hemi, sol, sol.target, luzFlash, sombraJog]);

function aplicarNivel(n) {
  nivel = n; const N = NIVEIS[n];
  razaoPixel = Math.min(devicePixelRatio || 1, N.pixel);
  renderer.setPixelRatio(razaoPixel);
  ligarSombras(N.sombras, N.mapa);
}
function ligarSombras(sim, mapa) {
  sombrasLigadas = sim;
  renderer.shadowMap.enabled = sim; sol.castShadow = sim;
  if (mapa) sol.shadow.mapSize.set(mapa, mapa);
  if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null; }
  cena.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); });
}
function sombra(o) { o.traverse(n => { if (n.isMesh && !n.material.isMeshBasicMaterial) n.castShadow = true; }); }
function posicionarSol() {
  // a sombra acompanha o jogador, centrada um pouco à frente de onde ele olha
  const fx = -Math.sin(camera.rotation.y), fz = -Math.cos(camera.rotation.y);
  sol.target.position.set(Math.round((camera.position.x + fx * 11) * 2) / 2, 0, Math.round((camera.position.z + fz * 11) * 2) / 2);
  sol.position.copy(sol.target.position).addScaledVector(SOL_DIR, 80);
}
// manchas escuras no chão para quando as sombras de verdade estão desligadas
const blobs = [];
const gBlob = new THREE.PlaneGeometry(2.5, 2.5); gBlob.rotateX(-Math.PI / 2);
const mBlob = new THREE.MeshBasicMaterial({ color: 0x0a1020, transparent: true, opacity: 0.4, depthWrite: false, alphaMap: (() => {      // sombra de contato macia, sem borda marcada
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#999'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})() });
function criarBlob(alvo, r) { const m = new THREE.Mesh(gBlob, mBlob); m.scale.setScalar(r); cena.add(m); blobs.push({ m, alvo, r }); }
// reflexo do céu nos metais (robôs, arma, tanque)
let ambienteFeito = false, texAmbiente = null;
function criarAmbiente() {
  if (ambienteFeito || !mundo || !mundo.cupula) return;
  ambienteFeito = true;
  try {
    const pm = new THREE.PMREMGenerator(renderer), c2 = new THREE.Scene();
    const cm = new THREE.Mesh(mundo.cupula.geometry, mundo.cupula.material); cm.rotation.y = mundo.ceu.rotation.y; c2.add(cm);
    const chao2 = new THREE.Mesh(new THREE.CircleGeometry(130, 16), new THREE.MeshBasicMaterial({ color: 0x4d5a36 }));
    chao2.rotation.x = -Math.PI / 2; chao2.position.y = -2; c2.add(chao2);
    const tex = pm.fromScene(c2, 0.03).texture;
    if (texAmbiente) texAmbiente.dispose();
    texAmbiente = tex;
    cena.environment = tex; cenaVM.environment = tex;
    cena.environmentIntensity = 0.6; cenaVM.environmentIntensity = 1.3;
    chao2.geometry.dispose(); pm.dispose();
  } catch (e) { /* aparelho sem suporte: segue sem reflexo */ }
}

// arma e mãos em primeira pessoa (cena separada, desenhada por cima)
const cenaVM = new THREE.Scene();
const camVM = new THREE.PerspectiveCamera(52, 1, 0.01, 10);
cenaVM.add(new THREE.HemisphereLight(0xeaf4ff, 0x404a3a, 1.25));
const solVM = new THREE.DirectionalLight(0xffffff, 1.4); solVM.position.set(1, 2, 1); cenaVM.add(solVM);
const armaVM = new THREE.Group(); cenaVM.add(armaVM);
const ak = criarAK(); ak.scale.setScalar(1); armaVM.add(ak);
const maos = criarMaosAK(); ak.add(maos.d, maos.e);          // mãos presas à arma: andam juntas, sem atravessá-la
const VM = { x: 0.125, y: -0.15, z: -0.44, rx: 0.02, ry: 0.07, rz: 0.03 };      // onde a arma fica na tela
const punho = criarPunhoFechado(-1); punho.visible = false; cenaVM.add(punho);   // mão esquerda do golpe
const luzLado = new THREE.DirectionalLight(0xcfe6ff, 0.7); luzLado.position.set(-2, 0.5, 0.5); cenaVM.add(luzLado);
// cápsulas que saltam da AK a cada tiro
const capsulas = [];
{
  const g = new THREE.CylinderGeometry(0.0045, 0.0045, 0.02, 6), m = mat(0xd9a441, { metal: 0.8, rugosidade: 0.3 });
  for (let i = 0; i < 8; i++) { const o = new THREE.Mesh(g, m); o.visible = false; cenaVM.add(o); capsulas.push({ o, vida: 0, v: new THREE.Vector3() }); }
}
function soltarCapsula() {
  const c = capsulas.find(x => x.vida <= 0); if (!c) return;
  c.o.position.set(ak.position.x + 0.03, ak.position.y + 0.02, ak.position.z + 0.03);
  c.v.set(0.7 + Math.random() * 0.5, 0.9 + Math.random() * 0.5, 0.15 - Math.random() * 0.3);
  c.vida = 0.55; c.o.visible = true; c.o.rotation.set(Math.random() * 6, Math.random() * 6, 0);
}

function redimensionar() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = camVM.aspect = w / h;
  camera.updateProjectionMatrix(); camVM.updateProjectionMatrix();
  verificarOrientacao();
}
addEventListener('resize', redimensionar);
addEventListener('orientationchange', () => setTimeout(redimensionar, 200));

// ---------------------------------------------------------------- estado
let estado = 'carregando';   // menu | jogando | pausado | morto | vitoria | tela
let numFase = 1, fase = null, mundo = null, D = null, clima = null;
const jog = {
  pos: new THREE.Vector3(), yaw: 0, pitch: 0, energia: 100, energiaMax: 100, vidas: 4, municao: 60, balas: 6,
  noTanque: false, protecao: 0, esperaTiro: 0, esperaGolpe: 0, esperaClique: 0, passo: 0, recuo: 0, golpeAnim: 0,
  cp: 0, chefeCp: false, tremor: 0, dano: 10, tirosDados: 0, giroTotal: 0, andado: 0,
  vx: 0, vz: 0, olhX: 0, olhY: 0, rolo: 0, balX: 0, balY: 0, batida: 0,
};
let tanque = null, aliado = null, chefe = null;
let drones = [], fila = [], ondas = [], rastro = [], projeteis = [], drops = [], timers = [], tirosInimigos = [];
let ondasSom = [], fio = null, contaMisto = 0;      // fase 3: ondas de som do chefe, fio elétrico no chão e alternância dos voadores
let MUN = municaoDaFase(1);                                   // munição desta fase (fica mais escassa a cada fase)
// placar da tentativa: pontos dos robôs, tempo jogado e pontaria
const placar = { pontos: 0, tempo: 0, tiros: 0, acertos: 0, robos: 0 };
const milhar = n => Math.round(n).toLocaleString('pt-BR');
const relogio = seg => Math.floor(seg / 60) + ':' + String(Math.floor(seg % 60)).padStart(2, '0');
const CORES_TIRO = [0xffe28a, 0xffb347, 0xff7a3a, 0xff4a4a, 0xff3ad0, 0x9a6bff, 0x4ab4ff, 0x4affd2, 0xffffff, 0xffffff];
const mostradas = new Set();
let tunelAgora = false;
let tutorial = null;

const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), dirTiro = new THREE.Vector3();

function melhoriasAtuais() {
  const c = salvar.contarMelhorias(dados);
  return {
    energiaMax: BASE.energiaJogador + c.energia * BASE.energiaPorMelhoria,
    dano: BASE.danoAK + c.dano * BASE.danoAKPorMelhoria,
    tanqueMax: BASE.resistenciaTanque + c.tanque * BASE.resistenciaPorMelhoria,
    c,
  };
}

function agendar(seg, fn) { timers.push({ t: seg, fn }); }

// ---------------------------------------------------------------- efeitos (pools pequenos)
const texBola = texturaBola();
const tracos = [];
for (let i = 0; i < 12; i++) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffe28a, transparent: true, opacity: 0.9 }));
  l.frustumCulled = false; l.visible = false; tracos.push({ l, vida: 0 });
}
function traco(a, b, cor = 0xffe28a) {
  const t = tracos.find(x => x.vida <= 0) || tracos[0];
  const p = t.l.geometry.attributes.position;
  p.setXYZ(0, a.x, a.y, a.z); p.setXYZ(1, b.x, b.y, b.z); p.needsUpdate = true;
  t.l.material.color.set(cor); t.l.material.opacity = 0.9; t.vida = 0.07; t.l.visible = true;
  if (!t.l.parent) cena.add(t.l);
}
const faiscas = [];
const mFaisca = new THREE.SpriteMaterial({ map: texBola, color: 0xffd27a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
for (let i = 0; i < (movel ? 36 : 60); i++) { const s = new THREE.Sprite(mFaisca); s.visible = false; faiscas.push({ s, vida: 0, v: new THREE.Vector3() }); }
function soltarFaiscas(p, n, cor = 0xffd27a, forca = 4, tam = 0.25) {
  for (let i = 0; i < n; i++) {
    const f = faiscas.find(x => x.vida <= 0); if (!f) return;
    if (!f.s.parent) cena.add(f.s);
    f.s.material = cor === 0xffd27a ? mFaisca : corFaisca(cor);
    f.s.position.copy(p); f.s.visible = true; f.vida = 0.35 + Math.random() * 0.3; f.tam = tam;
    f.v.set((Math.random() - 0.5) * forca, Math.random() * forca, (Math.random() - 0.5) * forca);
  }
}
const cacheFaisca = new Map();
function corFaisca(cor) {
  if (!cacheFaisca.has(cor)) cacheFaisca.set(cor, new THREE.SpriteMaterial({ map: texBola, color: cor, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  return cacheFaisca.get(cor);
}
const explosoes = [];
const gExp = new THREE.SphereGeometry(1, 12, 8);
function explosao(p, raio) {
  const m = new THREE.Mesh(gExp, new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.copy(p); cena.add(m);
  explosoes.push({ m, t: 0, raio });
  soltarFaiscas(p, 10, 0xffb050, 9, 0.5);
  if (mundo) for (let i = 0; i < 3; i++) mundo.soltarChama(p.x + (Math.random() - 0.5) * raio * 0.5, p.y + 0.3, p.z + (Math.random() - 0.5) * raio * 0.5, raio * 0.9, 1.3, 'fumaca');
  clarao(p, Math.min(2.5, raio * 0.6), 0.12);
  tocar.explosao(camera.position.distanceTo(p));
}

// ---------------------------------------------------------------- montar a fase
function limparCena() {
  for (const o of [...cena.children]) {
    if (fixos.has(o)) continue;
    cena.remove(o);
    if (tracos.some(t => t.l === o) || faiscas.some(f => f.s === o)) continue;
    o.traverse(n => { if (n.isMesh || n.isInstancedMesh) n.geometry?.dispose?.(); });
  }
  for (const t of tracos) t.vida = 0;
  for (const f of faiscas) { f.vida = 0; f.s.visible = false; }
  explosoes.length = 0; blobs.length = 0;
}

function montarFase(n) {
  numFase = n; fase = FASES[n - 1]; MUN = municaoDaFase(n);
  limparCena();
  cena.background = new THREE.Color(fase.cenario.ceu);
  mundo = criarMundo(cena, fase, qualidade);
  // cada fase tem a sua luz (hora do dia, direção do sol, neblina)
  const L = fase.cenario.luz || {};
  sol.color.set(L.sol ?? 0xfff0d2); sol.intensity = L.forca ?? 2.6;
  hemi.color.set(L.hemiCeu ?? 0xdcefff); hemi.groundColor.set(L.hemiChao ?? 0x4a5a34); hemi.intensity = L.hemiForca ?? 1.15;
  SOL_DIR.set(48, 62, 30).normalize().applyAxisAngle(EIXO_Y, L.giro || 0);
  renderer.toneMappingExposure = L.exposicao ?? 1.12;
  cena.fog = new THREE.Fog(mundo.corHorizonte, L.nevoaPerto ?? 32, L.nevoaLonge ?? 108);
  D = mundo.desenho;
  // chuva, tempestade, sol saindo, neve: só nas fases que têm clima
  clima = criarClima(cena, fase, qualidade, { sol, hemi, renderer });
  if (!clima) som.chuva(0);
  ambienteFeito = false; criarAmbiente();
  mundo.aoTrocarCeu = () => { ambienteFeito = false; criarAmbiente(); cena.fog.color.copy(mundo.corHorizonte); };   // céu de foto carregou: refaz o reflexo
  mundo.aoLancarBola = a => { if (a.bloqueia) dica('Cuidado! Bola de fogo no céu!', 3, 'bola'); };
  mundo.aoAcertarArvore = (a, d) => {
    jog.tremor = Math.max(jog.tremor, 0.4 / (1 + d / 14));
  };
  mundo.aoCairArvore = (a, d) => {
    jog.tremor = Math.max(jog.tremor, 0.5 / (1 + d / 10));
  };
  mundo.aoCairRaio = (a, d) => {            // raio na árvore: o céu clareia de uma vez e apaga devagar
    if (clima) clima.relampago(1, false);
    jog.tremor = Math.max(jog.tremor, 0.55 / (1 + d / 18));
  };

  const m = melhoriasAtuais();
  // tanque
  const tg = criarTanque(); cena.add(tg); sombra(tg); criarBlob(tg, 2.6);
  tanque = { g: tg, pos: tg.position, rumo: D.tanque.rumo, torre: 0, cano: 0, vel: 0, resist: m.tanqueMax, max: m.tanqueMax, desativado: false, espera: 0, fumaca: 0 };
  tanque.pos.set(D.tanque.x, 0, D.tanque.z); tg.rotation.y = tanque.rumo;

  // aliado com escopeta
  const ag = criarCameraman(0xffc04a, 0x3a3c42);
  armarAliado(ag);                // braços dobrados segurando a escopeta com as duas mãos
  cena.add(ag); sombra(ag); criarBlob(ag, 0.5);
  aliado = { g: ag, pos: ag.position, yaw: 0, espera: 1, idx: 0, anim: 0, clarao: 0 };

  // chefe
  const privada = fase.chefeTipo === 'privada', caixaSom = fase.chefeTipo === 'caixaSom', espad = fase.chefeTipo === 'espadachim', lant = fase.chefeTipo === 'lanternas';
  const duas = fase.chefeTipo === 'cabeca' ? criarTVManCabeca() : null;          // corpo e cabeça separados
  const cg = lant ? criarGiganteLanternas() : duas ? duas.corpo : espad ? criarTVManEspadachim() : caixaSom ? criarCaixaSomGigante() : privada ? criarCameramanPrivada() : criarTVManRoxo(); cena.add(cg); sombra(cg); criarBlob(cg, lant ? 3.0 : duas || espad ? 1.5 : caixaSom ? 3.3 : privada ? 2 : 1.3);
  if (caixaSom || duas || espad || lant) cg.rotation.order = 'YXZ';
  const estrelas = new THREE.Group();
  for (let i = 0; i < 3; i++) { const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), mat(0xffe14a, { brilho: true })); e.position.set(Math.cos(i * 2.1) * 0.9, 0, Math.sin(i * 2.1) * 0.9); estrelas.add(e); }
  estrelas.position.y = lant ? 8.9 : caixaSom ? 8.6 : espad ? 6.5 : privada ? 4.3 : 4.1; estrelas.visible = false; cg.add(estrelas);
  if (caixaSom) estrelas.scale.setScalar(2.4);
  if (espad) estrelas.scale.setScalar(1.5);
  if (lant) estrelas.scale.setScalar(2.3);
  if (duas) { duas.cabeca.add(estrelas); estrelas.position.y = 1.4; estrelas.scale.setScalar(1.3); }
  const anelAviso = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.08, 6, 28), new THREE.MeshBasicMaterial({ color: 0xff4040, transparent: true, opacity: 0.8 }));
  anelAviso.rotation.x = Math.PI / 2; anelAviso.position.y = 0.2; anelAviso.visible = false; cg.add(anelAviso);
  chefe = {
    tipo: 'chefe', g: cg, pos: cg.position, max: fase.chefeDados.energia, energia: fase.chefeDados.energia,
    estado: 'aguardando', t: 0, ativo: false, fase2: false, investidas: 0, ang: 0, dir: new THREE.Vector3(), acertou: false,
    flash: 0, estrelas, anelAviso, nome: fase.chefe, tirosBlindado: 0, estadoAnt: '',
    // onde o tiro acerta (altura a partir do chão do chefe e raio) e o meio do corpo, para o aliado mirar
    esf: lant ? [{ dy: 1.6, r: 1.35 }, { dy: 4.9, r: 1.75 }, { dy: 7.1, r: 1.2 }] : espad ? [{ dy: 1.5, r: 1.0 }, { dy: 3.3, r: 1.1 }, { dy: 4.9, r: 0.95 }] : duas ? [{ dy: 1.5, r: 0.95 }, { dy: 3.1, r: 1.0 }, { dy: 4.87, r: 1.0 }] : caixaSom ? [{ dy: 1.55, r: 1.3 }, { dy: 4.5, r: 1.65 }, { dy: 7.05, r: 1.35 }] : privada ? [{ dy: 1.7, r: 1.45 }, { dy: 3.85, r: 1.05 }] : [{ dy: 1.75, r: 0.85 }, { dy: 2.95, r: 0.9 }],
    meio: lant ? 4.6 : espad ? 3.2 : duas ? 3.0 : caixaSom ? 4.5 : privada ? 2.8 : 1.8, dest: new THREE.Vector3(), rajadas: 0, mao: 0, lancT: 0, rearmar: 0,
    // Caixa de Som Gigante: ondas da série, passo da caminhada, queda do céu, braço que cai na segunda etapa
    serie: 0, angOnda: 0, ladoOnda: 1, andar: 0, vy: 0, bracoSolto: null, previa: null,
    // TV Man de Cabeça Destacável: a cabeça (modelo separado), as linhas de mira, o desvio e a salva de lasers
    cab: duas ? duas.cabeca : null, miras: [], esquiva: 0, desvioT: 0, desvX: 0, desvZ: 0, atirou: false, salva: 0, alvoV: null, esfJunto: null, esfSolta: null,
    // TV Man Espadachim: giros da espada, intervalo entre os golpes do giro e a defesa que rebate os tiros
    giros: 0, hitT: 0, somT: 0, rebate: false, rebateT: 0,
  };
  if (espad) for (let i = 0; i < 2; i++) { const m = criarMiraTorreta(); cena.add(m); chefe.miras.push(m); }
  // Gigante das Lanternas: marca do soco no chão, força da luz das lanternas e da claridade na tela
  if (lant) { chefe.marca = criarMarcaSoco(fase.chefeDados.alcanceSoco); cena.add(chefe.marca); Object.assign(chefe, { clarao: 0, luz: 0.1, socos: 0, socoX: 0, socoZ: 0, travou: false, maoAlt: false, balanco: 0, aj: 0, tTotal: 1 }); }
  if (duas) {
    cena.add(duas.cabeca); sombra(duas.cabeca); criarBlob(duas.cabeca, 0.95); duas.cabeca.visible = false;
    for (let i = 0; i < 2; i++) { const m = criarMiraTorreta(); cena.add(m); chefe.miras.push(m); }
    chefe.esfJunto = chefe.esf; chefe.esfSolta = [{ dx: 0, dy: 0, dz: 0, r: 1.08 }]; chefe.alvoV = new THREE.Vector3();
  }
  chefe.pos.set(D.arena.x, 16, D.arena.z - 10); cg.visible = false;

  ondas = D.ondas.map(o => ({ ...o, feita: false }));
  drones = []; fila = []; projeteis = []; drops = []; timers = []; tirosInimigos = [];
  bolasNeve = []; jog.frio = 0; criarEstalactites(); limparTelaFase6();
  ondasSom = []; fio = null; contaMisto = 0;
  placar.pontos = placar.tempo = placar.tiros = placar.acertos = placar.robos = 0;
  jog.vidas = BASE.vidasPorFase;
  jog.municao = MUN.ak; jog.balas = MUN.balas;
  jog.cp = 0; jog.chefeCp = false; jog.passo = 0;
  jog.energiaMax = m.energiaMax; jog.dano = m.dano; jog.corTiro = CORES_TIRO[Math.min(9, m.c.dano)];
  // as melhorias que estão valendo aparecem no painel, para dar para ver que fazem diferença
  const lm = [];
  if (m.c.dano) lm.push(`💥 tiro ${m.dano}`);
  if (m.c.energia) lm.push(`❤️ ${m.energiaMax}`);
  if (m.c.tanque) lm.push(`🛡️ ${m.tanqueMax}`);
  $('hudMelhorias').textContent = lm.join('  '); $('hudMelhorias').classList.toggle('oculto', !lm.length);
  mostradas.clear();
  tutorial = fase.tutorial ? { passo: 0, t: 0 } : null;
  colocarNoCheckpoint();
  atualizarMarcos();
  $('chefe').classList.add('oculto');
  $('hudFase').textContent = 'FASE ' + n;
  hudCache.pts = hudCache.tmp = undefined;
  esconderDica();
}

function colocarNoCheckpoint() {
  const cp = jog.chefeCp ? D.entradaArena : D.checkpoints[jog.cp];
  jog.pos.set(cp.x, 0, cp.z);
  // olha para o próximo ponto do caminho
  const prox = jog.chefeCp ? D.arena : (D.checkpoints[jog.cp + 1] || D.entradaArena);
  jog.yaw = Math.atan2(-(prox.x - cp.x), -(prox.z - cp.z)); jog.pitch = 0;
  jog.energia = jog.energiaMax;
  jog.municao = Math.max(jog.municao, MUN.minimoAK);
  jog.balas = Math.max(jog.balas, MUN.minimoBalas);
  jog.noTanque = false; jog.protecao = BASE.protecaoAoReaparecer; jog.esperaTiro = 0.3;
  jog.vx = jog.vz = 0; jog.olhX = jog.olhY = 0; document.body.classList.remove('noTanque');
  // tanque volta consertado ao lado do checkpoint
  tanque.resist = tanque.max; tanque.desativado = false; tanque.vel = 0; tanque.torre = 0; tanque.cano = 0;
  if (jog.cp === 0 && !jog.chefeCp && tanque.pos.distanceTo(tmpV.set(D.tanque.x, 0, D.tanque.z)) < 0.1) {
    // começo da fase: tanque fica estacionado na clareira
  } else {
    const fx = -Math.sin(jog.yaw), fz = -Math.cos(jog.yaw);
    const opcoes = [[fz * 5, -fx * 5], [-fz * 5, fx * 5], [fx * 7, fz * 7], [-fx * 6, -fz * 6]];
    let ok = false;
    for (const [ox, oz] of opcoes) {
      const x = cp.x + ox, z = cp.z + oz;
      if (mundo.distCaminho(x, z) < -2.4) { tanque.pos.set(x, 0, z); ok = true; break; }
    }
    if (!ok) tanque.pos.set(cp.x + fx * 6, 0, cp.z + fz * 6);
    mundo.limitar(tanque.pos, 2.1);
    tanque.rumo = jog.yaw;
  }
  tanque.g.userData.torre.visible = true;
  // aliado aparece logo atrás
  aliado.pos.set(jog.pos.x + Math.sin(jog.yaw) * 3 + 1, 0, jog.pos.z + Math.cos(jog.yaw) * 3);
  mundo.limitar(aliado.pos, 0.4);
  rastro = [{ x: aliado.pos.x, z: aliado.pos.z }, { x: jog.pos.x, z: jog.pos.z }]; aliado.idx = 1;
  // inimigos pequenos somem; o chefe mantém a energia que tinha
  const yetisVivos = drones.filter(d => d.ativo && d.yeti).map(d => ({ x: d.origX, z: d.origZ }));      // o Pé-Grande não some: volta para o lugar dele, inteiro
  for (const d of drones) { d.g.visible = false; cena.remove(d.g); }
  drones = []; fila = [];
  for (const y of yetisVivos) fila.push({ x: y.x, z: y.z, t: 1.5, classe: 'yeti' });
  limparNeve(); jog.frio = 0; limparTelaFase6();
  limparOndasSom();
  for (const p of projeteis) cena.remove(p.m); projeteis = [];
  for (const p of tirosInimigos) cena.remove(p.g); tirosInimigos = [];
  if (chefe.ativo && chefe.estado !== 'derrotado') {
    const privada = fase.chefeTipo === 'privada', caixaSom = fase.chefeTipo === 'caixaSom', cabeca = fase.chefeTipo === 'cabeca', lant = fase.chefeTipo === 'lanternas', espad = fase.chefeTipo === 'espadachim' || lant;
    chefe.estado = caixaSom || cabeca || espad ? 'andando' : privada ? 'voando' : 'rondando'; chefe.t = 3.5; chefe.rajadas = 0;
    chefe.pos.set(D.arena.x, caixaSom || cabeca || espad ? 0 : privada ? 2 : 0.5, D.arena.z - 10); chefe.dest.copy(chefe.pos);
    if (espad) { chefe.serie = 0; chefe.rebate = false; chefe.vy = 0; }
    if (lant) { chefe.socos = 0; chefe.marca.visible = false; chefe.clarao = 0; }
    if (cabeca) encaixarCabeca(chefe);                    // a cabeça volta para o corpo
    if (caixaSom) { const u = chefe.g.userData; u.corpo.rotation.set(0, 0, 0); u.corpo.position.y = 0; u.cabeca.rotation.z = 0; }
    if (privada) { const u = chefe.g.userData; u.desD.visible = u.desE.visible = true; }
  }
  // segunda etapa da Caixa de Som Gigante: o braço e o fio continuam no chão
  if (fase.chefeTipo === 'caixaSom' && chefe.fase2) soltarBraco(true);
}

// ---------------------------------------------------------------- telas
const telas = ['telaInicio', 'telaFases', 'telaSom', 'telaPausa', 'telaMelhoria', 'telaProxima', 'telaCarregando', 'telaNome', 'telaSair', 'telaPontos', 'telaRanking'];
const TELAS_COM_PAINEL = ['telaInicio', 'telaNome'], TELAS_COM_FAIXA = ['telaFases', 'telaSom', 'telaPausa', 'telaMelhoria', 'telaProxima', 'telaPontos'];
function mostrarTela(id) {
  for (const t of telas) $(t).classList.toggle('oculto', t !== id);
  $('painelRank').classList.toggle('oculto', !TELAS_COM_PAINEL.includes(id));          // o ranking fica sempre à vista: painel, faixa ou linha na partida
  $('chipRank').classList.toggle('oculto', !TELAS_COM_FAIXA.includes(id));
  const jogando = id === null;
  $('hud').classList.toggle('oculto', !jogando);
  $('controles').classList.toggle('oculto', !jogando);
  document.body.classList.toggle('jogando', jogando);
}
let telaAntesDoSom = 'telaInicio';

// Ao abrir o jogo, a primeira tela é sempre a de escolher o jogador. Dentro da mesma sessão (o jogo recarregou
// sozinho para se atualizar, por exemplo) a escolha já feita continua valendo.
const SESSAO = 'bf_jogador_escolhido';
function sessaoEscolhida() { try { return sessionStorage.getItem(SESSAO) === '1'; } catch (e) { return false; } }
function marcarSessao(v) { try { if (v) sessionStorage.setItem(SESSAO, '1'); else sessionStorage.removeItem(SESSAO); } catch (e) {} }
function irParaMenu(escolher = false) {
  limparTelaFase6();
  estado = 'menu'; entrada.ativo = false; soltarTudo();
  if (document.pointerLockElement) document.exitPointerLock();
  som.ambienteDesligar();
  montarFase(1);
  if (!dados.atual || escolher) { abrirNomes(null, true); return; }                  // abrindo o jogo: escolhe quem vai jogar
  marcarSessao(true);
  $('txtJogador').textContent = dados.atual;
  const tp = salvar.totalPontos(dados);
  $('txtPontosJogador').textContent = tp ? ` · ${milhar(tp)} pontos` : '';
  const emAndamento = dados.partida && FASES[dados.partida.fase - 1] && FASES[dados.partida.fase - 1].implementada ? dados.partida : null;
  $('btContinuar').disabled = !dados.jaJogou;
  $('btContinuar').classList.toggle('oculto', !dados.jaJogou); $('btJogar').classList.toggle('oculto', !!dados.jaJogou);
  $('btContinuar').textContent = emAndamento ? `Continuar (fase ${emAndamento.fase})` : 'Continuar';
  $('dicaInicio').textContent = movel ? 'Jogue com o aparelho deitado.' : 'No computador: W, A, S, D para andar, mouse para mirar, clique para atirar, F para o golpe, E para o tanque e P para pausar.';
  mostrarTela('telaInicio');
  instalar.aoVoltarMenu();
  desenharRanking(); sincronizarRanking();
}

// ---------------- jogadores: igual aos outros Jogos da Varanda. Quem já jogou toca no nome na lista (os deste
// aparelho e os do ranking); quem é novo cadastra um nome que ainda não existe. As fases, as melhorias e os
// recordes ficam guardados no aparelho e também junto do nome, no servidor.
let trocaDeNome = null;                                        // nome que precisa ser trocado (já era de outro jogador no ranking)
let escolhendoAoAbrir = false, raizNome = 'escolha', visaoNome = 'escolha', nomesBuscadosEm = 0, conferindoNome = false;
const progressoPuxado = {};
const chaveNome = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
function verNome(qual) {
  visaoNome = qual;
  for (const v of ['Escolha', 'Lista', 'Novo']) $('v' + v).classList.toggle('oculto', v.toLowerCase() !== qual);
  if (qual !== 'novo') $('campoNome').blur();
  if (qual !== 'lista') $('buscaNome').blur();
  $('erroNome').textContent = ''; $('erroLista').textContent = '';
  const naRaiz = qual === raizNome, voltar = $('btVoltarNome');
  voltar.textContent = !naRaiz ? 'Voltar' : trocaDeNome ? 'Agora não' : 'Voltar';
  voltar.classList.toggle('oculto', naRaiz && (!dados.atual || escolhendoAoAbrir));
  $('btOutrosJogos').classList.toggle('oculto', !NA_VARANDA || !naRaiz || !voltar.classList.contains('oculto'));
  if (qual === 'lista') { montarListaNomes(); buscarNomes(); }
  if (qual === 'novo') { $('campoNome').value = ''; if (!movel) setTimeout(() => { try { $('campoNome').focus(); } catch (e) {} }, 60); }
}
function abrirNomes(trocar = null, aoAbrir = false) {
  estado = 'menu'; trocaDeNome = trocar; escolhendoAoAbrir = aoAbrir && !trocar;
  const temLocais = salvar.jogadores(dados).length > 0;
  raizNome = trocar || !temLocais ? 'escolha' : 'lista';         // quem já tem jogador no aparelho cai direto na lista
  $('tituloEscolha').textContent = trocar ? `O nome ${trocar} já existe` : 'Você já jogou aqui?';
  $('obsEscolha').textContent = trocar
    ? `Se ${trocar} é você, toque em JÁ JOGUEI e escolha o seu nome. Se não é, toque em SOU NOVO e escolha outro nome: suas fases e seus pontos continuam com você.`
    : (foiReiniciado && !temLocais ? 'O ranking recomeçou do zero! ' : '') + 'Seu jogo fica salvo no seu nome e vale em qualquer aparelho.';
  $('tituloNome').textContent = trocar ? 'Escolha outro nome' : 'Qual é o seu nome?';
  $('obsNome').textContent = 'O nome aparece no ranking e não pode ser igual ao de outro jogador.';
  $('buscaNome').value = '';
  mostrarTela('telaNome');
  verNome(raizNome);
  desenharRanking(); sincronizarRanking();
}
// lista "Toque no seu nome": primeiro os jogadores deste aparelho (com fase e pontos), depois os outros nomes do ranking
function montarListaNomes() {
  const lista = $('listaJogadores'); lista.innerHTML = '';
  const filtro = chaveNome($('buscaNome').value);
  const locais = salvar.jogadores(dados);
  locais.sort((a, b) => (b.nome === dados.atual) - (a.nome === dados.atual) || b.pontos - a.pontos);     // quem jogou por último vem primeiro
  const rk = dados.base.rankCache.lista || [], vistos = {};
  for (const j of locais) vistos[chaveNome(j.nome)] = true;
  const deFora = (dados.base.rankCache.nomes || []).filter(l => !vistos[chaveNome(l.nome)] && (vistos[chaveNome(l.nome)] = true));
  $('buscaNome').classList.toggle('oculto', locais.length + deFora.length < 9 && !filtro);
  let n = 0;
  const cartao = (nome, linha, classe, aoTocar) => {
    if (filtro && chaveNome(nome).indexOf(filtro) < 0) return;
    const b = document.createElement('button'), rosto = document.createElement('span'), d = document.createElement('span'), nm = document.createElement('b');
    rosto.className = 'rosto'; rosto.textContent = nome.charAt(0).toUpperCase();
    d.className = 'dadosJog'; nm.textContent = nome; d.append(nm);
    if (linha) { const f = document.createElement('i'); f.textContent = linha; d.append(f); }
    const pos = rk.findIndex(l => chaveNome(l.nome) === chaveNome(nome));
    if (pos >= 0 && rk[pos].pontos > 0) { const p = document.createElement('i'); p.className = 'pos'; p.textContent = (pos === 0 ? '\u{1F451} ' : '') + (pos + 1) + 'º no ranking'; d.append(p); }
    b.className = classe; b.append(rosto, d); b.onclick = aoTocar;
    lista.appendChild(b); n++;
  };
  for (const j of locais) cartao(j.nome, 'Fase ' + j.fase + (j.emAndamento ? ' (em andamento)' : '') + (j.pontos ? ' · ' + milhar(j.pontos) + ' pontos' : ''),
    j.nome === dados.atual && locais.length > 1 ? 'ultimo' : '', () => escolherNome(j.nome, j.nome));
  for (const l of deFora) cartao(l.nome, l.pontos ? milhar(l.pontos) + ' pontos' : '', 'deFora', () => escolherNome(l.nome, null));
  if (!n) { const p = document.createElement('p'); p.textContent = filtro ? 'Nenhum nome encontrado.' : navigator.onLine ? 'Ninguém jogou ainda. Volte e toque em SOU NOVO.' : 'Sem internet para buscar os nomes. Tente de novo quando a conexão voltar.'; lista.appendChild(p); }
}
async function buscarNomes(forcar = false) {
  if (!navigator.onLine || (!forcar && Date.now() - nomesBuscadosEm < 30000)) return;
  nomesBuscadosEm = Date.now();
  const l = await rank.nomes();
  if (!l) { nomesBuscadosEm = 0; return; }
  dados.base.rankCache.nomes = l; salvar.gravar(dados);
  if (visaoNome === 'lista' && !$('telaNome').classList.contains('oculto') && !conferindoNome) montarListaNomes();
}
// tocou num nome: o deste aparelho entra direto; o que veio do ranking traz o jogo dele do servidor para este aparelho
async function escolherNome(nome, local) {
  if (conferindoNome) return;
  const erro = $('erroLista');
  if (local && dados.base.perfis[local] && dados.base.perfis[local].rank !== 'ocupado') {
    tocar.clique(); trocaDeNome = null; salvar.entrar(dados, local); irParaMenu(); return;
  }
  if (local && !trocaDeNome) trocaDeNome = local;               // nome criado sem internet que já era de outro aparelho
  conferindoNome = true; erro.textContent = 'Buscando o seu jogo...';
  const s = await rank.entrar(nome);
  conferindoNome = false;
  if (s === null) { erro.textContent = 'Sem internet. Tente de novo quando a conexão voltar.'; return; }
  if (s === false) { erro.textContent = 'Esse nome não está mais no ranking. Toque em SOU NOVO para cadastrar.'; buscarNomes(true); return; }
  let alvo;
  if (trocaDeNome && dados.base.perfis[trocaDeNome]) {
    alvo = trocaDeNome;
    if (chaveNome(alvo) !== chaveNome(s.nome)) {
      if (!salvar.renomear(dados, alvo, s.nome)) { erro.textContent = `Já existe um jogador chamado ${s.nome} neste aparelho. Toque no cartão dele.`; return; }
      alvo = s.nome;
    }
    dados.atual = alvo;
  } else {
    salvar.entrar(dados, salvar.existente(dados, s.nome) || s.nome); alvo = dados.atual;
  }
  dados.dono = s.dono; dados.rank = 'ok'; dados.enviado = 0;
  salvar.juntarProgresso(dados, alvo, s.progresso, REINICIO, TEMPORADA);
  progressoPuxado[alvo] = true;
  salvar.gravar(dados); trocaDeNome = null; rankAvisado = false;
  tocar.clique(); irParaMenu();
  avisoMenu(`Bem-vindo de volta, ${alvo}!`);
}
$('btJaJoguei').onclick = () => { tocar.clique(); verNome('lista'); };
$('btSouNovo').onclick = () => { tocar.clique(); verNome('novo'); };
$('btNovoDaLista').onclick = () => { tocar.clique(); verNome('novo'); };
$('buscaNome').addEventListener('input', montarListaNomes);
$('btEntrarNome').onclick = async () => {
  if (conferindoNome) return;
  const nome = salvar.limparNome($('campoNome').value), erro = $('erroNome');
  const repetido = n => { erro.textContent = `O nome ${n} já existe. Coloque o sobrenome ou um apelido. Se é você, volte e toque em JÁ JOGUEI.`; tocar.semMunicao(); };
  if (!nome) { erro.textContent = 'Escreva o seu nome para jogar.'; return; }
  const jaTem = salvar.existente(dados, nome);
  if (jaTem) { repetido(jaTem); return; }
  // nome novo: confere no ranking se já tem dono (não pode haver dois jogadores com o mesmo nome)
  conferindoNome = true; erro.textContent = 'Conferindo o nome...'; $('btEntrarNome').disabled = true;
  const r = await rank.cadastrar(nome, dados.base.dono);
  conferindoNome = false; $('btEntrarNome').disabled = false;
  if (r === 'existe') { repetido(nome); buscarNomes(true); return; }
  if (r === 'invalido') { erro.textContent = 'Esse nome não pode ser usado. Escolha outro.'; return; }
  if (trocaDeNome) {
    if (r !== 'ok') { erro.textContent = 'Sem internet. Troque o nome quando a conexão voltar.'; return; }
    salvar.renomear(dados, trocaDeNome, nome); dados.rank = 'ok'; dados.enviado = 0; dados.dono = '';
  } else {
    salvar.entrar(dados, nome); dados.rank = r === 'ok' ? 'ok' : 'pendente';       // sem internet: cadastra no ranking depois
  }
  salvar.gravar(dados); trocaDeNome = null;
  tocar.clique(); $('campoNome').blur(); irParaMenu();
  if (r !== 'ok') avisoMenu('Sem internet: seu nome entra no ranking quando a conexão voltar.');
};
$('campoNome').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('btEntrarNome').click(); } });

// ---------------- ranking online: o painel do menu mostra os primeiros e a posição do jogador; o 1º fica em destaque
let rankOcupado = false, rankBuscadoEm = 0, rankPosicao = 0, rankAvisado = false;
function avisoMenu(txt) { const a = $('avisoAtualizar'); a.textContent = txt; a.classList.remove('oculto'); agendarReal(() => a.classList.add('oculto'), 6000); }
function agendarReal(fn, ms) { setTimeout(fn, ms); }
function linhaRanking(l, classe, comFases) {
  const d = document.createElement('div'); d.className = 'rkLinha ' + classe;
  const p = document.createElement('span'), n = document.createElement('span'), v = document.createElement('span');
  p.className = 'p'; n.className = 'n'; v.className = 'v';
  p.textContent = l.pos === 1 && l.pontos > 0 ? '\u{1F451}' : l.pos + 'º'; n.textContent = l.nome; v.textContent = milhar(l.pontos);
  d.append(p, n);
  if (comFases) { const f = document.createElement('span'); f.className = 'f'; f.textContent = l.fases + (l.fases === 1 ? ' fase' : ' fases'); d.append(f); }
  d.append(v);
  return d;
}
function listaDoRanking() {
  // junta a lista que veio do servidor com os pontos do jogador atual (que podem ainda não ter subido)
  const eu = dados.atual, meus = salvar.totalPontos(dados);
  if (!dados.base.rankCache.quando) return [];                      // a lista do servidor nunca chegou: não inventa posição
  let lista = (dados.base.rankCache.lista || []).map(l => ({ ...l }));
  if (eu && meus > 0 && dados.rank !== 'ocupado') {
    const i = lista.findIndex(l => l.nome.toLowerCase() === eu.toLowerCase());
    if (i >= 0) lista[i].pontos = Math.max(lista[i].pontos, meus);
    else if (lista.length < 100 || meus > lista[lista.length - 1].pontos) lista.push({ nome: eu, pontos: meus, fases: Object.keys(dados.recordes || {}).length });
    lista.sort((a, b) => b.pontos - a.pontos);
  }
  lista.forEach((l, i) => { l.pos = i + 1; l.eu = !!eu && l.nome.toLowerCase() === eu.toLowerCase(); });
  return lista;
}
// versões curtas do ranking: a faixa do canto (telas sem o painel) e a linha da partida
function desenharRankingCurto(lista) {
  const chip = $('chipRank'), hud = $('hudRank'); chip.textContent = ''; hud.textContent = '';
  if (!lista.length) { chip.textContent = '\u{1F3C6} Ranking: ' + (dados.base.rankCache.quando ? 'ninguém pontuou ainda' : 'aparece com internet'); return; }
  const p = lista[0], eu = lista.find(l => l.eu);
  const b = document.createElement('b'); b.textContent = '\u{1F3C6} 1º ' + p.nome + ' · ' + milhar(p.pontos);
  chip.append(b);
  if (eu && eu.pos > 1) { const e = document.createElement('em'); e.textContent = 'Você: ' + eu.pos + 'º · ' + milhar(eu.pontos); chip.append(e); }
  hud.textContent = eu ? (eu.pos === 1 ? '\u{1F451} Você está em 1º' : '\u{1F3C6} Você: ' + eu.pos + 'º · 1º ' + p.nome) : '\u{1F3C6} 1º ' + p.nome + ' · ' + milhar(p.pontos);
}
function desenharRanking() {
  const lista = listaDoRanking(), box = $('rkLista'); box.innerHTML = '';
  if (!lista.length) {
    const v = document.createElement('div'); v.className = 'rkVazio';
    v.textContent = dados.base.rankCache.quando ? 'Ninguém pontuou ainda. Vença uma fase e seja o primeiro!' : 'O ranking aparece quando o aparelho estiver com internet.';
    box.appendChild(v);
  }
  // na escolha do jogador ninguém entrou ainda: ficam marcados todos os jogadores deste aparelho
  const naEscolha = escolhendoAoAbrir && !$('telaNome').classList.contains('oculto');
  if (naEscolha) { const daqui = new Set(Object.keys(dados.base.perfis).map(n => n.toLowerCase())); for (const l of lista) l.eu = daqui.has(l.nome.toLowerCase()); }
  for (const l of lista.slice(0, 5)) box.appendChild(linhaRanking(l, (l.pos === 1 ? 'primeiro ' : '') + (l.eu ? 'eu' : '')));
  const eu = naEscolha ? null : lista.find(l => l.eu);
  if (eu && eu.pos > 5) box.appendChild(linhaRanking(eu, 'eu fora'));
  desenharRankingCurto(naEscolha ? [] : lista);
  $('btRanking').classList.toggle('oculto', lista.length <= 5);
  rankPosicao = eu ? eu.pos : 0;
  const todos = $('rkTodos');
  if (!$('telaRanking').classList.contains('oculto')) { todos.innerHTML = ''; for (const l of lista) todos.appendChild(linhaRanking(l, (l.pos === 1 ? 'primeiro ' : '') + (l.eu ? 'eu' : ''), true)); }
  return lista;
}
// Conversa com o servidor: cadastra o nome (se ainda não subiu), manda os pontos novos e busca a lista.
// Nunca trava o jogo; a lista é buscada no máximo uma vez por minuto.
let sincronizando = false;
async function sincronizarRanking(forcar = false) {
  if (sincronizando || !navigator.onLine) return;
  sincronizando = true;
  try {
    const nome = dados.atual, dono = dados.dono || dados.base.dono;
    if (!nome) { /* primeira vez no aparelho: só busca a lista */ }
    else if (dados.rank !== 'ok') {
      const r = await rank.cadastrar(nome, dono);
      if (dados.atual !== nome) return;
      if (r === 'ok') { dados.rank = 'ok'; salvar.gravar(dados); }
      else if (r === 'existe') { dados.rank = 'ocupado'; salvar.gravar(dados); }
    }
    // progresso junto do nome: busca o do servidor ao entrar (outro aparelho pode ter avançado) e antes de subir o daqui
    let progresso = null;
    if (nome && dados.rank === 'ok') {
      progresso = JSON.stringify(salvar.progressoDe(dados, REINICIO));
      if (!progressoPuxado[nome] || progresso !== dados.guardado) {
        const s = await rank.entrar(nome);
        if (dados.atual !== nome) return;
        if (s) {
          progressoPuxado[nome] = true;
          if (salvar.juntarProgresso(dados, nome, s.progresso, REINICIO, TEMPORADA)) {
            progresso = JSON.stringify(salvar.progressoDe(dados, REINICIO));
            if (estado === 'menu' && !$('telaInicio').classList.contains('oculto')) { $('btContinuar').disabled = !dados.jaJogou; const tp = salvar.totalPontos(dados); $('txtPontosJogador').textContent = tp ? ` · ${milhar(tp)} pontos` : ''; }
          }
        } else if (s === false) { dados.rank = 'pendente'; salvar.gravar(dados); }      // o nome saiu do ranking: cadastra de novo na próxima
      }
    }
    if (!nome) { /* nada a enviar */ }
    else if (dados.rank === 'ocupado') {
      if (estado === 'menu' && !rankAvisado && !$('telaInicio').classList.contains('oculto')) { rankAvisado = true; abrirNomes(nome); }
    } else if (dados.rank === 'ok') {
      const total = salvar.totalPontos(dados);
      if (total > (dados.enviado || 0)) {
        const pos = await rank.enviar(nome, dono, total, Object.keys(dados.recordes || {}).length, TEMPORADA);
        if (dados.atual !== nome) return;
        if (pos > 0) { dados.enviado = total; salvar.gravar(dados); forcar = true; }
        else if (pos === -1) { dados.rank = 'ocupado'; salvar.gravar(dados); }
      }
      if (progressoPuxado[nome] && progresso && progresso !== dados.guardado) {
        const ok = await rank.guardar(nome, dono, JSON.parse(progresso));
        if (dados.atual !== nome) return;
        if (ok) { dados.guardado = progresso; salvar.gravar(dados); }
      }
    }
    if (forcar || Date.now() - rankBuscadoEm > 60000) {
      const lista = await rank.ver();
      if (lista) { rankBuscadoEm = Date.now(); dados.base.rankCache = { lista, quando: Date.now(), nomes: dados.base.rankCache.nomes || [] }; salvar.gravar(dados); }
      else rankBuscadoEm = Date.now() + 240000;       // o servidor não respondeu: só tenta de novo daqui a 5 minutos
    }
    desenharRanking(); textoRankingNaTelaDePontos();
  } finally { sincronizando = false; }
}
function textoRankingNaTelaDePontos() {
  const el = $('ptsRanking'); if (!el || $('telaPontos').classList.contains('oculto')) return;
  if (!navigator.onLine) { el.textContent = 'Sem internet: seus pontos vão para o ranking quando a conexão voltar.'; return; }
  const lista = listaDoRanking(), eu = lista.find(l => l.eu);
  if (!eu) { el.textContent = dados.rank === 'ocupado' ? 'Para entrar no ranking, troque o seu nome no menu.' : ''; return; }
  const acima = lista[eu.pos - 2];
  el.textContent = eu.pos === 1 ? '\u{1F451} Você está em 1º lugar no ranking!'
    : `Ranking: ${eu.pos}º lugar, com ${milhar(eu.pontos)} pontos. Faltam ${milhar(acima.pontos - eu.pontos + 10)} para passar ${acima.nome}.`;
}
let telaAntesDoRanking = 'telaInicio';
$('btRanking').onclick = () => { tocar.clique(); telaAntesDoRanking = $('telaNome').classList.contains('oculto') ? 'telaInicio' : 'telaNome'; mostrarTela('telaRanking'); $('rkAviso').textContent = navigator.onLine ? 'Soma da melhor pontuação de cada fase.' : 'Sem internet: esta é a última lista que chegou.'; desenharRanking(); sincronizarRanking(); };
$('btVoltarRanking').onclick = () => { tocar.clique(); mostrarTela(telaAntesDoRanking); desenharRanking(); };
window.addEventListener('online', () => sincronizarRanking(true));
// Ranking sempre em dia: fora da partida, a lista é buscada de novo a cada minuto e quando o jogo volta para a frente.
// (Durante a partida não busca, para não dar tranco; ao vencer a fase os pontos sobem e a lista vem na hora.)
function manterRankingEmDia() { if (document.visibilityState === 'visible' && estado !== 'jogando' && Date.now() - rankBuscadoEm > 60000) sincronizarRanking(); }
setInterval(manterRankingEmDia, 20000);
document.addEventListener('visibilitychange', manterRankingEmDia);
$('btTrocarJogador').onclick = () => { tocar.clique(); abrirNomes(); };
$('btVoltarNome').onclick = () => { tocar.clique(); if (visaoNome !== raizNome) { verNome(raizNome); return; } trocaDeNome = null; irParaMenu(); };
$('btOutrosJogos').onclick = () => { tocar.clique(); voltarParaOsJogos(); };

// ---------------- partida em andamento: guardada a cada checkpoint, ao pausar e ao sair
function salvarPartida() {
  if (!mundo || !dados.atual || !(estado === 'jogando' || estado === 'morto' || estado === 'pausado')) return;
  dados.partida = {
    fase: numFase, cp: jog.cp, chefeCp: jog.chefeCp, vidas: Math.max(1, jog.vidas), municao: jog.municao, balas: jog.balas,
    caixas: mundo.caixas.map((c, i) => c.ativa ? -1 : i).filter(i => i >= 0),
    ramo: mundo.ramoFechado.ramo, chefe: chefe.ativo ? chefe.energia : null, quando: Date.now(),
    placar: { ...placar },
  };
  salvar.gravar(dados);
}
function aplicarPartida(p) {
  jog.cp = Math.min(p.cp || 0, D.checkpoints.length - 1); jog.chefeCp = !!p.chefeCp;
  jog.vidas = Math.max(1, Math.min(BASE.vidasPorFase, p.vidas || 1));
  jog.municao = p.municao ?? jog.municao; jog.balas = p.balas ?? jog.balas;
  for (const i of p.caixas || []) { const c = mundo.caixas[i]; if (c) { c.ativa = false; c.g.visible = false; } }
  const z = (jog.chefeCp ? D.entradaArena : D.checkpoints[jog.cp]).z;
  for (const o of ondas) if (z < o.gatilhoZ) o.feita = true;            // robôs que já ficaram para trás não voltam
  mundo.restaurar(p.ramo, z);                                            // árvore que já tinha caído continua caída
  if (p.chefe != null) { chefe.energia = Math.max(1, p.chefe); chefe.fase2 = chefe.energia < chefe.max * 0.5; }
  if (jog.cp > 0 || jog.chefeCp) tutorial = null;
  if (p.placar) for (const k in placar) placar[k] = +p.placar[k] || 0;       // pontos e tempo continuam de onde pararam
  colocarNoCheckpoint(); atualizarMarcos();
}

// dentro do aplicativo Jogos da Varanda (pasta batalha/), sair do jogo é voltar para a lista de jogos
const NA_VARANDA = /\/batalha\/(index\.html)?$/.test(location.pathname);
function voltarParaOsJogos() {
  try { salvarPartida(); } catch (e) { /* segue */ }
  marcarSessao(false);
  estado = 'tela'; entrada.ativo = false; soltarTudo();
  try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { /* segue */ }
  try { som.ambienteDesligar(); som.suspender(); } catch (e) { /* segue */ }
  try { screen.orientation?.unlock?.(); } catch (e) { /* segue */ }
  location.href = '../';
}

function sairDoJogo() {
  if (NA_VARANDA) { voltarParaOsJogos(); return; }
  salvarPartida(); marcarSessao(false);
  estado = 'tela'; entrada.ativo = false; soltarTudo();
  if (document.pointerLockElement) document.exitPointerLock();
  som.ambienteDesligar(); som.suspender();
  $('txtSair').textContent = dados.atual ? `Jogo salvo, ${dados.atual}! Pode fechar o jogo.` : 'Pode fechar o jogo.';
  mostrarTela('telaSair');
  try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) {}
  setTimeout(() => { try { window.close(); } catch (e) {} }, 250);       // fecha a janela quando o aparelho deixa
}

function abrirFases() {
  const lista = $('listaFases'); lista.innerHTML = '';
  const rec = dados.recordes || {};
  const relogio = (t) => typeof t === 'number' && t > 0 ? `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}` : '';
  let vencidas = 0, prontas = 0, marcouAgora = false;
  for (const f of FASES) {
    const b = document.createElement('button');
    const liberada = f.numero <= dados.desbloqueada, r = rec[f.numero], venceu = !!(r || dados.melhorias[f.numero]);
    if (f.implementada) prontas++;
    let st, cls, acao = '';
    if (!f.implementada) { st = 'Em construção'; cls = 'breve'; }
    else if (!liberada) { st = `🔒 Vença a fase ${f.numero - 1}`; cls = 'bloq'; }
    else if (venceu) {
      vencidas++; cls = 'vencida';
      st = r ? `${'★'.repeat(r.estrelas)}${'☆'.repeat(3 - r.estrelas)} ${milhar(r.pontos)} pts${relogio(r.tempo) ? ' · ' + relogio(r.tempo) : ''}` : '✔ Vencida · sem recorde';
      acao = 'Jogar de novo';
    } else { st = 'Ainda não venceu'; cls = 'pronta' + (marcouAgora ? '' : ' agora'); marcouAgora = true; acao = '▶ Jogar'; }
    b.className = cls;
    b.innerHTML = `<span class="n">${f.numero}${venceu && f.implementada && liberada ? ' <i>✔</i>' : ''}</span><span class="nm">${f.chefe}</span><span class="st">${st}</span>${acao ? `<span class="ac">${acao}</span>` : ''}`;
    b.onclick = () => {
      tocar.clique();
      if (!f.implementada) { avisoTela(`A fase ${f.numero} ainda está em construção.`); return; }
      if (!liberada) { avisoTela(`Vença a fase ${f.numero - 1} para liberar a fase ${f.numero}.`); return; }
      comecarFase(f.numero);
    };
    lista.appendChild(b);
  }
  const c = salvar.contarMelhorias(dados);
  $('resumoFases').innerHTML = `Você venceu <b>${vencidas}</b> de ${prontas} fases · Total: <b>${milhar(salvar.totalPontos(dados))} pontos</b>`;
  $('melhoriasAtuais').textContent = `O total é a soma do seu recorde em cada fase e vale para o ranking. Melhorias: ❤️ energia ×${c.energia} · 💥 AK-47 ×${c.dano} · 🛡️ tanque ×${c.tanque}`;
  $('btNova').textContent = 'Nova partida';
  mostrarTela('telaFases');
}
function avisoTela(txt) { $('melhoriasAtuais').textContent = txt; }

function comecarFase(n, partida = null) {
  som.iniciar(); som.retomar(); som.ambienteLigar();
  telaCheia();
  if (!dados.jaJogou) { dados.jaJogou = true; salvar.gravar(dados); }
  n = Math.max(1, Math.min(n, dados.desbloqueada || 1));          // cada jogador segue a sua sequência: só entra em fase que ele mesmo liberou
  if (partida && partida.fase !== n) partida = null;
  montarFase(n);
  if (partida) aplicarPartida(partida);
  mostrarTela(null);
  estado = 'jogando'; entrada.ativo = true; soltarTudo();
  salvarPartida();
  $('controles').classList.remove('joyUsado');
  verificarOrientacao();
  if (!movel) dica('Clique na tela para mirar com o mouse.', 4, 'mouse');
}

function pausar() {
  if (estado !== 'jogando' && estado !== 'morto') return;
  estado = 'pausado'; entrada.ativo = false; soltarTudo();
  salvarPartida();
  if (document.pointerLockElement) document.exitPointerLock();
  mostrarTela('telaPausa');
  som.suspender();
}
function retomar() {
  if (orientacaoRetrato()) return;
  hudCache.noT = undefined;
  mostrarTela(null); estado = 'jogando'; entrada.ativo = true; soltarTudo(); som.retomar();
}

function telaCheia() {
  if (!movel) return;
  const el = document.documentElement;
  try {
    const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : null;
    if (p && p.then) p.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
  } catch (e) {}
}

function orientacaoRetrato() { return movel && innerHeight > innerWidth; }
function verificarOrientacao() {
  const retrato = orientacaoRetrato();
  $('telaGirar').classList.toggle('oculto', !retrato);
  if (retrato && (estado === 'jogando' || estado === 'morto')) pausar();
}

const NOMES_GRAF = { auto: 'Gráficos: automático', alta: 'Gráficos: alto', media: 'Gráficos: médio', baixa: 'Gráficos: leve' };
function atualizarBotoesSom() {
  $('btSomLiga').textContent = dados.som.ligado ? 'Som: ligado' : 'Som: desligado';
  $('volSom').value = Math.round(dados.som.volume * 100);
  $('volMira').value = Math.round(dados.mira * 100);
  $('btGraficos').textContent = NOMES_GRAF[dados.graficos];
  $('btTiroAuto').textContent = dados.tiroAuto ? 'Tiro automático da AK: ligado' : 'Tiro automático da AK: desligado';
}
function trocarSom() {
  dados.som.ligado = !dados.som.ligado; som.configurar(dados.som); salvar.gravar(dados); atualizarBotoesSom();
}

$('btJogar').onclick = () => { tocar.clique(); som.iniciar(); if (!dados.jaJogou) comecarFase(1); else abrirFases(); };
$('btFases').onclick = () => { tocar.clique(); som.iniciar(); abrirFases(); };
$('btContinuar').onclick = () => {
  som.iniciar(); tocar.clique();
  const p = dados.partida;
  if (p && FASES[p.fase - 1] && FASES[p.fase - 1].implementada) { comecarFase(p.fase, p); return; }   // volta de onde parou
  let n = Math.min(dados.desbloqueada, 10);
  while (n > 1 && !FASES[n - 1].implementada) n--;
  comecarFase(n);
};
$('btSom').onclick = () => { som.iniciar(); telaAntesDoSom = 'telaInicio'; atualizarBotoesSom(); mostrarTela('telaSom'); };
$('btSomLiga').onclick = () => { som.iniciar(); trocarSom(); tocar.clique(); };
$('volSom').oninput = e => { dados.som.volume = e.target.value / 100; som.configurar(dados.som); som.retomar(); };
$('volSom').onchange = () => { salvar.gravar(dados); tocar.clique(); };
$('btVoltarSom').onclick = () => { tocar.clique(); mostrarTela(telaAntesDoSom); };
$('btVoltarFases').onclick = () => irParaMenu();
$('btNova').onclick = () => {
  const b = $('btNova');
  if (b.textContent !== 'Toque de novo para apagar tudo') { b.textContent = 'Toque de novo para apagar tudo'; return; }
  dados = salvar.novaPartida(dados);
  abrirFases(); avisoTela(`Progresso de ${dados.atual} apagado. A nova partida começa na fase 1.`);
};
$('btRetomar').onclick = () => { tocar.clique(); retomar(); };
$('btReiniciar').onclick = () => { tocar.clique(); comecarFase(numFase); };
$('btSomPausa').onclick = () => { tocar.clique(); telaAntesDoSom = 'telaPausa'; atualizarBotoesSom(); mostrarTela('telaSom'); };
$('volMira').oninput = e => { dados.mira = e.target.value / 100; };
$('volMira').onchange = () => { salvar.gravar(dados); tocar.clique(); };
$('btGraficos').onclick = () => {
  const ordem = ['auto', 'alta', 'media', 'baixa'];
  dados.graficos = ordem[(ordem.indexOf(dados.graficos) + 1) % ordem.length];
  dados.base.auto = null; salvar.gravar(dados); aplicarNivel(nivelDe(dados.graficos)); redimensionar(); atualizarBotoesSom(); tocar.clique();
};
$('btMenu').onclick = () => { tocar.clique(); irParaMenu(); };
$('btSairPausa').onclick = () => { som.retomar(); tocar.clique(); sairDoJogo(); };
$('btSair').onclick = () => { tocar.clique(); sairDoJogo(); };
// dentro da Varanda o botão padrão "Todos os jogos" entra no lugar do "Sair do jogo" (na tela do nome quem decide é abrirNome)
if (NA_VARANDA) {
  for (const b of document.querySelectorAll('.todosJogos:not(#btOutrosJogos)')) { b.classList.remove('oculto'); b.onclick = () => { tocar.clique(); voltarParaOsJogos(); }; }
  $('btSair').classList.add('oculto'); $('btSairPausa').classList.add('oculto');
}
$('btVoltarSair').onclick = () => { som.retomar(); irParaMenu(true); };
$('btTiroAuto').onclick = () => { dados.tiroAuto = !dados.tiroAuto; salvar.gravar(dados); atualizarBotoesSom(); tocar.clique(); };
$('btProxMenu').onclick = () => { tocar.clique(); irParaMenu(); };

document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });
document.addEventListener('pointerlockchange', () => {
  if (!movel && !document.pointerLockElement && estado === 'jogando') pausar();
});

// ---------------------------------------------------------------- dicas e avisos
let dicaT = 0;
function dica(txt, dur = 4, chave = null) {
  if (chave) { if (mostradas.has(chave)) return; mostradas.add(chave); }
  const el = $('dica'); el.textContent = txt; el.classList.remove('oculto'); dicaT = dur;
}
function esconderDica() { $('dica').classList.add('oculto'); dicaT = 0; }
let avisoT = 0;
function aviso(txt, dur = 1.5, pequeno = false) {
  const el = $('aviso'); el.textContent = txt; el.classList.toggle('pequeno', pequeno); el.classList.remove('oculto'); avisoT = dur;
}

const T = movel ? {
  andar: 'Arraste o dedo no lado ESQUERDO da tela para andar.',
  olhar: 'Arraste o dedo no lado DIREITO da tela para mirar.',
  atirar: 'Segure o botão ATIRAR para disparar. Para mirar atirando, arraste o dedo sem soltar.',
  entrar: 'Um tanque! Toque em ENTRAR para pilotar.',
  noTanque: 'No tanque: o joystick dirige, o lado direito da tela mira o canhão, ATIRAR dispara e SAIR desce.',
  golpe: 'Robô colado em você? Use o GOLPE: ele não gasta munição.',
} : {
  andar: 'Use as teclas W, A, S, D ou as setas para andar.',
  olhar: 'Clique na tela e mova o mouse para mirar.',
  atirar: 'Segure o botão esquerdo do mouse ou a barra de espaço para atirar.',
  entrar: 'Um tanque! Aperte E para entrar.',
  noTanque: 'No tanque: W, A, S, D dirigem, o mouse mira o canhão, o clique dispara e E sai.',
  golpe: 'Robô colado em você? Aperte F ou o botão direito do mouse para dar um golpe.',
};

function atualizarTutorial(dt) {
  if (!tutorial) return;
  const tu = tutorial;
  if (tu.passo === 0) { dica(T.andar, 99); tu.passo = 1; }
  else if (tu.passo === 1 && jog.andado > 4) { dica(T.olhar, 99); tu.passo = 2; }
  else if (tu.passo === 2 && jog.giroTotal > 0.9) { dica(T.atirar, 99); tu.passo = 3; }
  else if (tu.passo === 3 && jog.tirosDados >= 6) { dica('A munição acaba! Pegue as caixas pelo caminho: a amarela é da AK-47 e a laranja é do canhão.', 6); tu.passo = 4; }
}

// ---------------------------------------------------------------- combate do jogador
function alvosAtivos() {
  const l = [];
  for (const d of drones) if (d.ativo) l.push(d);
  if (chefe.ativo && chefe.estado !== 'derrotado' && chefe.estado !== 'entrada') l.push(chefe);
  return l;
}
const _poolEsf = {};
function esferasDe(a) {
  if (!a.esf) return [{ c: a.pos, r: a.raio }];
  // chefe e soldados de corpo inteiro: várias esferas, uma em cima da outra
  const n = a.esf.length, l = _poolEsf[n] || (_poolEsf[n] = a.esf.map(() => ({ c: new THREE.Vector3(), r: 0 })));
  for (let i = 0; i < n; i++) { const e = a.esf[i]; l[i].c.set(a.pos.x + (e.dx || 0), a.pos.y + e.dy, a.pos.z + (e.dz || 0)); l[i].r = e.r; }
  return l;
}
const escondido = a => !!a.arv && a.estado === 'escondido';
// distância até o primeiro tronco de árvore grossa no caminho do tiro (a bala para nele)
let _troncoBatido = null;
function raioTronco(o, d, max) {
  const T = mundo.troncos; let m = Infinity;
  if (!T || !T.length) return m;
  const a = d.x * d.x + d.z * d.z; if (a < 1e-6) return m;
  for (const tr of T) {
    const fx = o.x - tr.x, fz = o.z - tr.z, b = fx * d.x + fz * d.z, c = fx * fx + fz * fz - tr.r * tr.r;
    const disc = b * b - a * c; if (disc < 0) continue;
    const t = (-b - Math.sqrt(disc)) / a;
    if (t > 0 && t < max && t < m) { const y = o.y + d.y * t; if (y > 0 && y < tr.alt) { m = t; _troncoBatido = tr; } }
  }
  return m;
}
function raio(o, d, alcance) {
  let melhor = null, mt = alcance;
  const ajuda = entrada.usouToque ? 1.4 : 1.1;
  const tronco = raioTronco(o, d, alcance); if (tronco < mt) mt = tronco;       // o que está atrás do tronco não leva o tiro
  for (const a of alvosAtivos()) {
    const aj = escondido(a) ? 1 : ajuda;
    for (const e of esferasDe(a)) {
      tmpV.subVectors(e.c, o);
      const t = tmpV.dot(d);
      if (t < 0 || t > mt) continue;
      const d2 = tmpV.lengthSq() - t * t, r = e.r * aj;
      if (d2 < r * r) { mt = t; melhor = a; }
    }
  }
  return melhor ? { alvo: melhor, t: mt } : null;
}
function direcaoOlhar(out, yaw, pitch) {
  return out.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
}

function atirarAK() {
  jog.municao--; jog.tirosDados++; placar.tiros++;
  jog.esperaTiro = BASE.cadenciaAK; jog.recuo = 1;
  tocar.ak();
  direcaoOlhar(dirTiro, jog.yaw + (Math.random() - 0.5) * 0.018, jog.pitch + (Math.random() - 0.5) * 0.018);
  const o = camera.position;
  const h = raio(o, dirTiro, 80);
  const boca = tmpV2.copy(o).addScaledVector(dirTiro, 0.75);
  boca.x += Math.cos(jog.yaw) * 0.15; boca.z -= Math.sin(jog.yaw) * 0.15; boca.y -= 0.12;
  let alcance = h ? h.t : 60, chao = false, madeira = false;
  if (!h && dirTiro.y < -0.01) { const t = -o.y / dirTiro.y; if (t < 60) { alcance = t; chao = true; } }
  if (!h) { const tr = raioTronco(o, dirTiro, alcance); if (tr < alcance) { alcance = tr; chao = false; madeira = true; } }
  const fim = new THREE.Vector3().copy(o).addScaledVector(dirTiro, alcance);
  traco(boca, fim, jog.corTiro);
  clarao(boca, 0.55, 0.05);
  soltarCapsula();
  if (h && tiroBarrado(h.alvo)) causarDano(h.alvo, jog.dano, fim, 'jogador');         // bateu no escudo ou na espada: não conta como acerto
  else if (h) { placar.acertos++; causarDano(h.alvo, jog.dano, fim, 'jogador'); marcarAcerto(); soltarFaiscas(fim, 4 + Math.min(6, (jog.dano - BASE.danoAK) / 2 | 0)); }
  else if (madeira && _troncoBatido && _troncoBatido.metal) { soltarFaiscas(fim, 4, 0xffe9a8, 4, 0.16); tocar.metal(alcance); }      // bala na lataria do jipe: faíscas
  else if (madeira) { soltarFaiscas(fim, 3, 0xc9a273, 2, 0.14); tocar.madeira(alcance); }      // bala no tronco: lascas de madeira
  else if (chao) {                       // bala no chão: poeira e, às vezes, o zunido do ricochete
    mundo.soltarChama(fim.x, 0.15, fim.z, 0.9, 0.5, 'poeira'); soltarFaiscas(fim, 1, 0xffe0a0, 2, 0.15);
    if (Math.random() < 0.25) tocar.ricochete();
  }
}

let acertoT = 0;
function marcarAcerto() { acertoT = 0.12; $('mira').classList.add('acerto'); tocar.acerto(); }

function golpe() {
  if (jog.esperaGolpe > 0 || jog.noTanque) return;
  jog.esperaGolpe = BASE.intervaloGolpe; jog.golpeAnim = 0.3;
  tocar.golpe();
  const fx = -Math.sin(jog.yaw), fz = -Math.cos(jog.yaw);
  for (const a of alvosAtivos()) {
    const dx = a.pos.x - jog.pos.x, dz = a.pos.z - jog.pos.z, d = Math.hypot(dx, dz);
    const alcance = BASE.alcanceGolpe + (a.tipo === 'chefe' ? 1.4 : 0.5);
    if (d < alcance && (dx * fx + dz * fz) / (d || 1) > 0.25) {
      causarDano(a, BASE.danoGolpe, tmpV.set(a.pos.x, a.pos.y + (a.tipo === 'chefe' ? 1.7 : 0), a.pos.z), 'golpe');
      if (a.tipo === 'drone' && a.classe === 'yeti') { /* o Pé-Grande nem sai do lugar */ }
      else if (a.tipo === 'drone' && a.classe === 'urso') { a.vel.set(dx / d * 2.5, 0, dz / d * 2.5); if (a.estado === 'vindo') a.espera = Math.max(a.espera, 0.5); }      // o urso é pesado: quase não sai do lugar
      else if (a.tipo === 'drone') { a.vel.set(dx / d * 9, 3, dz / d * 9); a.estado = 'recuando'; a.t = 0.9; }
      marcarAcerto(); tocar.impacto(); jog.tremor = Math.max(jog.tremor, 0.1); soltarFaiscas(tmpV, 6, 0x9fe8ff, 5);
    }
  }
}

// alvo que não leva o tiro agora: o chefe se defendendo com a espada ou o robô de escudo com o escudo levantado
const tiroBarrado = a => a.tipo === 'chefe' ? !!a.rebate : !!a.escudoAlto;
function causarDano(a, v, ponto, fonte) {
  if (a.tipo === 'drone') {
    if (a.escudoAlto && (fonte === 'jogador' || fonte === 'aliado')) {          // robô de escudo: a bala para no escudo
      if (ponto) soltarFaiscas(ponto, 4, 0x9fdcff, 4, 0.18);
      a.escudoFlash = 0.15;
      if (fonte === 'jogador') { tocar.rebate(a.pos.distanceTo(camera.position)); dica('O tiro não passa pelo escudo! Atire quando ele baixar o escudo para atirar, ou chegue perto e use o GOLPE.', 6, 'escudoTiro'); }
      return;
    }
    // quem tirou a energia: o ponto só vale para o jogador se foi ele (tiro, golpe ou tanque) quem fez a maior parte
    const tirou = Math.min(v, Math.max(0, a.energia));
    if (fonte === 'aliado') a.danoAliado = (a.danoAliado || 0) + tirou; else a.danoJog = (a.danoJog || 0) + tirou;
    a.energia -= v; a.flash = 0.1;
    if (a.energia <= 0) destruirDrone(a, true, fonte);
  } else danoChefe(v, fonte, ponto);
}

// ---------------------------------------------------------------- tanque
function pertoDoTanque() { return !tanque.desativado && Math.hypot(jog.pos.x - tanque.pos.x, jog.pos.z - tanque.pos.z) < 4.3; }
function entrarTanque() {
  jog.noTanque = true; tocar.entrar();
  jog.pitch = THREE.MathUtils.clamp(jog.pitch, -0.12, 0.32); tanque.torre = jog.yaw - tanque.rumo; tanque.re = false;
  document.body.classList.add('noTanque');
  dica(T.noTanque, 6, 'noTanque');
}
function sairTanque(forcado = false) {
  jog.noTanque = false; tocar.entrar();
  tanque.g.userData.torre.visible = true;
  document.body.classList.remove('noTanque');
  jog.pitch = 0; jog.vx = jog.vz = 0; som.motor(false);
  // desce do lado esquerdo; se não couber, do direito ou atrás
  const r = tanque.rumo, lx = -Math.cos(r), lz = Math.sin(r);
  for (const [ox, oz] of [[lx * 3.4, lz * 3.4], [-lx * 3.4, -lz * 3.4], [Math.sin(r) * 4, Math.cos(r) * 4], [-Math.sin(r) * 4, -Math.cos(r) * 4]]) {
    const x = tanque.pos.x + ox, z = tanque.pos.z + oz;
    if (mundo.distCaminho(x, z) < -0.6) { jog.pos.set(x, 0, z); break; }
  }
  mundo.limitar(jog.pos, 0.45);
  tanque.vel = 0;
  if (forcado) dica('O tanque quebrou! Continue a pé.', 4);
}
function danoTanque(v) {
  if (tanque.desativado) return;
  tanque.resist -= v; flashDano(0.5); tocar.batidaTanque(); jog.tremor = Math.max(jog.tremor, 0.15);
  if (tanque.resist <= 0) {
    tanque.resist = 0; tanque.desativado = true;
    explosao(tmpV.set(tanque.pos.x, 1.6, tanque.pos.z), 2);
    if (jog.noTanque) sairTanque(true);
  }
}
function atirarCanhao() {
  jog.balas--; placar.tiros++; tanque.espera = BASE.intervaloCanhao; jog.recuo = 1.6; jog.tremor = 0.5;
  tocar.canhao();
  direcaoOlhar(dirTiro, jog.yaw, jog.pitch + 0.02);
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), mat(0xffd27a, { brilho: true }));
  // a bala sai da boca do canhão de verdade e vai para onde a mira aponta
  const ut = tanque.g.userData; tanque.g.updateMatrixWorld(true);
  ut.cano.localToWorld(m.position.copy(ut.boca));
  const alvoTiro = tmpV.copy(camera.position).addScaledVector(dirTiro, 45);
  const vTiro = alvoTiro.sub(m.position).normalize().multiplyScalar(58);
  cena.add(m);
  projeteis.push({ m, v: vTiro.clone(), vida: 2.5 });
  tanque.coice = 1;
  soltarFaiscas(m.position, 8, 0xffc070, 4, 0.7);
  clarao(m.position, 2.2, 0.13);
  for (let i = 0; i < 3; i++) mundo.soltarChama(m.position.x + dirTiro.x * i * 0.6, m.position.y, m.position.z + dirTiro.z * i * 0.6, 1.6 + i * 0.5, 1.1, 'fumaca');
}
function atualizarProjeteis(dt) {
  for (let i = projeteis.length - 1; i >= 0; i--) {
    const p = projeteis[i];
    p.v.y -= 7 * dt; p.m.position.addScaledVector(p.v, dt); p.vida -= dt;
    let bate = p.vida <= 0 || p.m.position.y <= 0.15 || mundo.distCaminho(p.m.position.x, p.m.position.z) > 3;
    if (!bate) for (const a of alvosAtivos()) {
      for (const e of esferasDe(a)) if (e.c.distanceTo(p.m.position) < e.r + 0.9) { bate = true; break; }
      if (bate) break;
    }
    if (!bate) for (const tr of mundo.troncos) if (Math.hypot(p.m.position.x - tr.x, p.m.position.z - tr.z) < tr.r + 0.35 && p.m.position.y < tr.alt) { bate = true; break; }
    if (bate) {
      const c = p.m.position;
      explosao(c, BASE.raioExplosaoCanhao);
      let pegou = false;
      for (const a of alvosAtivos()) {
        const d = Math.min(...esferasDe(a).map(e => e.c.distanceTo(c)));
        if (d < BASE.raioExplosaoCanhao) { pegou = true; causarDano(a, BASE.danoCanhao * (d < 1.6 ? 1 : 0.6), c, 'canhao'); }
      }
      if (pegou) placar.acertos++;
      cena.remove(p.m); p.m.geometry.dispose(); projeteis.splice(i, 1);
    }
  }
}

// ---------------------------------------------------------------- inimigos pequenos
// Cada fase tem o seu robô pequeno: "lamina" (fase 1, rodeia e corta de perto) ou "serra" (fase 2, mira e passa voando reto).
function criarInimigo(x, z, classe, arv) {
  classe = classe || fase.inimigos.tipo || 'lamina';
  if (classe === 'misto') classe = contaMisto++ % 2 ? 'serra' : 'lamina';        // fase 3 em diante: os dois voadores se alternam
  if (classe === 'yeti') return criarPeGrande(x, z);
  if (classe === 'lobo' || classe === 'urso') return criarBicho(x, z, classe);
  if (classe === 'soldado' || classe === 'atirador' || classe === 'escudeiro') return criarSoldadoInimigo(x, z, classe, arv);
  const serra = classe === 'serra';
  const g = serra ? criarSerra() : criarDrone();
  let telaMat = null;
  if (!serra) { telaMat = new THREE.MeshBasicMaterial({ color: 0x3cff9a, map: texturaMira() }); g.userData.tela.material = telaMat; }
  g.position.set(x, 5 + Math.random() * 2, z);
  cena.add(g); sombra(g);
  const ini = fase.inimigos;
  drones.push({
    tipo: 'drone', classe, raio: serra ? 0.62 : 0.55, g, pos: g.position, energia: ini.energia, estado: 'vindo', t: 0, vel: new THREE.Vector3(), flash: 0, ativo: true,
    golpeFeito: false, ang: Math.random() * 6.28, telaMat, bob: Math.random() * 6, espera: 0.8 + Math.random() * 1.4,
  });
  tocar.robo(camera.position.distanceTo(g.position));
}
function somarPontos(n) {
  placar.pontos += n;
  const el = $('placar'); el.classList.remove('pulo'); void el.offsetWidth; el.classList.add('pulo');
}
function destruirDrone(d, comPremio, fonte) {
  if (!d.ativo) return;
  d.ativo = false;
  explosao(tmpV.copy(d.pos), 1.2);
  soltarFaiscas(d.pos, 8, d.chao ? 0xff9a4a : d.classe === 'serra' ? 0xffb050 : 0x3cff9a, 6);
  d.g.visible = false; cena.remove(d.g);
  if (!comPremio) return;
  if (d.ajuda) { if (Math.random() < MUN.chanceDrop) criarDrop(d.pos.x, d.pos.z); return; }
  // robô que o aliado derrubou não conta para o jogador (nem ponto, nem na contagem); só deixa a munição cair.
  // Se o jogador já tinha tirado mais energia que o aliado e o aliado só deu o último tiro, o robô é do jogador.
  const doAliado = fonte === 'aliado' && (d.danoJog || 0) < (d.danoAliado || 0);
  if (fonte === 'aliado' && !doAliado) fonte = 'jogador';
  if (!doAliado) placar.robos++;
  // derrubar na mão vale mais; soldado e atirador escondido valem mais que o voador
  const base = d.bicho ? PONTOS[d.classe] : d.classe === 'atirador' ? PONTOS.atirador : d.classe === 'escudeiro' ? PONTOS.escudeiro : d.classe === 'soldado' ? PONTOS.soldado : PONTOS.robo;
  const pts = fonte === 'golpe' ? base + (PONTOS.roboGolpe - PONTOS.robo) : fonte === 'aliado' ? PONTOS.roboAliado : base;
  if (pts > 0) { somarPontos(pts); aviso('+' + pts, 0.7, true); }
  if (d.classe === 'yeti') { for (let i = 0; i < 4; i++) criarDrop(d.pos.x + Math.cos(i * 1.57) * 1.5, d.pos.z + Math.sin(i * 1.57) * 1.5); aviso('Pé-Grande derrubado!', 1.6, true); }      // devolve mais quatro caixotinhos quando cai
  else if (d.classe === 'urso') { criarDrop(d.pos.x - 0.9, d.pos.z); criarDrop(d.pos.x + 0.9, d.pos.z); criarDrop(d.pos.x, d.pos.z + 0.9); criarDrop(d.pos.x, d.pos.z - 0.9); }      // o urso gasta muita bala: sempre devolve quatro caixotinhos
  else if (d.classe === 'lobo') { criarDrop(d.pos.x - 0.5, d.pos.z); criarDrop(d.pos.x + 0.5, d.pos.z); }      // o lobo devolve dois
  else if (Math.random() < MUN.chanceDrop) criarDrop(d.pos.x, d.pos.z);
}
function criarDrop(x, z) {
  const p = { x, z }; mundo.limitar(p, 0.5);
  const g = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.34), new THREE.MeshLambertMaterial({ map: tex.caixote('AK', '#e9c22e') }));   // caixotinho que o robô deixa cair
  g.castShadow = true;
  g.position.set(p.x, 0.4, p.z); cena.add(g);
  drops.push({ g, vida: 25 });
}
function atualizarDrones(dt) {
  const ini = fase.inimigos;
  const difAgora = dificuldadeDaFase(fase.numero), naLuta = chefe.ativo && chefe.estado !== 'derrotado';
  // na luta com o chefe entram poucos de cada vez: os que sobraram do caminho e os ajudantes dele
  const max = naLuta ? Math.max(2, difAgora.chefeAjuda + 1) : Math.min(ini.maxSimultaneos, qualidade.maxDrones);
  if (naLuta && difAgora.chefeAjuda > 0 && chefe.estado !== 'entrada' && estado === 'jogando') {
    chefe.ajudaT = (chefe.ajudaT ?? difAgora.chefeAjudaCada * 0.7) - dt;
    if (chefe.ajudaT <= 0) {
      chefe.ajudaT = difAgora.chefeAjudaCada * (chefe.fase2 ? 0.8 : 1);
      const voando = drones.filter(d => d.ativo && !d.chao && !d.arv).length;
      if (voando + fila.length < difAgora.chefeAjuda) fila.push({ rel: true, ang: Math.random() * 6.28, R: 22 + Math.random() * 5, t: 0, ajuda: true });
    }
  }
  // ondas disparadas pelo caminho
  for (const o of ondas) if (!o.feita && jog.pos.z < o.gatilhoZ) {
    o.feita = true;
    // a cada fase a onda é maior e chega de mais lados: pela frente (o ponto da onda), pelos flancos e pelas costas
    const dif = dificuldadeDaFase(fase.numero), frente = Math.atan2(o.x - jog.pos.x, o.z - jog.pos.z);
    const LADOS = [0, 1.45, -1.45, Math.PI];
    const extra = o.semExtra ? 0 : dif.extra, reforco = o.semExtra ? 0 : dif.reforco;
    for (let i = 0; i < o.n + extra; i++) {
      const lado = i % dif.lados;
      if (lado === 0) fila.push({ x: o.x + (Math.random() - 0.5) * 8, z: o.z + (Math.random() - 0.5) * 6, t: 0 });
      else fila.push({ rel: true, ang: frente + LADOS[lado] + (Math.random() - 0.5) * 0.5, R: 23 + Math.random() * 6, t: 0.5 * i });
    }
    // reforço: chega alguns segundos depois, por trás ou pelos lados de onde o jogador estiver
    for (let i = 0; i < reforco; i++) fila.push({ rel: true, ang: frente + Math.PI + (Math.random() - 0.5) * 2.2, R: 24 + Math.random() * 6, t: 7 + i * 1.6 });
    // soldados-robô a pé (chegam andando pelo caminho) e atiradores escondidos atrás das árvores grossas
    for (let i = 0; i < (o.soldados || 0); i++) fila.push({ x: o.x + (i % 2 ? 4 : -4), z: o.z - 4 - i * 3, t: 0.8 + i * 1.6, classe: 'soldado' });
    for (let i = 0; i < (o.escudos || 0); i++) fila.push({ x: o.x + (i % 2 ? -6 : 6), z: o.z - 7 - i * 3, t: 2.2 + i * 2, classe: 'escudeiro' });
    if (o.escudos) agendar(3, () => dica('Robô de escudo! O tiro não passa pelo escudo: atire quando ele baixar o escudo para atirar.', 7, 'escudo'));
    for (const k of o.atiradores || []) if (mundo.troncos[k]) criarInimigo(0, 0, 'atirador', mundo.troncos[k]);
    // bichos-robô: os lobos chegam correndo pela frente e pelas costas (pelo caminho por onde o jogador veio); o urso vem pela frente
    for (let i = 0; i < (o.lobos || 0); i++) {
      let p = { x: o.x + (i % 4 < 2 ? -3 : 3), z: o.z - 8 - i * 2 };
      if (i % 2 === 1) for (let k = rastro.length - 1; k >= 0; k--) if (Math.hypot(rastro[k].x - jog.pos.x, rastro[k].z - jog.pos.z) > 27) { p = rastro[k]; break; }
      fila.push({ x: p.x, z: p.z, t: 1.2 + i * 1.4, classe: 'lobo' });
    }
    for (let i = 0; i < (o.ursos || 0); i++) fila.push({ x: o.x, z: o.z - 12 - i * 5, t: 3.5 + i * 4, classe: 'urso' });
    for (let i = 0; i < (o.yetis || 0); i++) fila.push({ x: o.x, z: o.z - 12 - i * 6, t: 1 + i * 5, classe: 'yeti' });
    if (o.yetis) { agendar(1.6, () => { tocar.rugido(20); aviso('Pé-Grande!', 2, true); }); agendar(3, () => dica('Pé-Grande! Ele joga bolas de neve: olhe o círculo azul no chão e saia de dentro dele.', 8, 'yeti')); }
    if (o.lobos) { tocar.uivo(); agendar(1.2, () => dica((fase.cenario.neve ? 'Lobos da neve!' : 'Lobos!') + ' Quando o olho piscar, ele vai pular em você: corra para o lado.', 6, 'lobo')); }
    if (o.ursos) agendar(o.lobos && !mostradas.has('urso') ? 8 : 4.5, () => dica((fase.cenario.neve ? 'Urso-polar!' : 'Urso!') + ' Quando ele levantar e rugir, corra para o lado: ele vem com tudo. Atire quando ele parar cansado.', 8, 'urso'));
    if (ini.tipo === 'serra') dica('Robôs-serra! Quando o olho piscar, saia da frente: eles avançam em linha reta.', 5, 'drones');
    else if (o.soldados) dica('Soldados-robô! Quando a luz vermelha mirar em você, corra para o lado.', 6, 'soldado');
    else dica('Robôs à vista! Mire e atire.', 3.5, 'drones');
    if ((o.atiradores || []).length) agendar(o.soldados && !mostradas.has('atirador') ? 6.5 : 0.1, () => dica('Tem robô escondido atrás da árvore grossa. Dê a volta nela ou espere ele sair para atirar.', 7, 'atirador'));
  }
  let vivos = drones.filter(d => d.ativo && !d.arv).length;       // o atirador escondido não ocupa a vaga dos outros
  for (const f of fila) if (f.t > 0) f.t -= dt;
  for (let i = 0; i < fila.length && vivos < max;) {
    const f = fila[i];
    if (f.t > 0) { i++; continue; }
    fila.splice(i, 1);
    if (f.rel) criarInimigo(jog.pos.x + Math.sin(f.ang) * f.R, jog.pos.z + Math.cos(f.ang) * f.R, f.classe); else criarInimigo(f.x, f.z, f.classe);
    if (f.ajuda) drones[drones.length - 1].ajuda = true;          // ajudante do chefe: não vale ponto (senão dava para ficar juntando pontos na luta)
    vivos++;
  }
  if (vivos === 0 && drones.length > 20) drones = [];

  const alvo = tmpV2;
  if (jog.noTanque) alvo.set(tanque.pos.x, 2.4, tanque.pos.z); else alvo.set(jog.pos.x, 1.45, jog.pos.z);
  for (const d of drones) {
    if (!d.ativo) continue;
    d.t -= dt; d.bob += dt * 3;
    const dx = alvo.x - d.pos.x, dz = alvo.z - d.pos.z, dist = Math.hypot(dx, dz) || 0.001;
    const v = ini.velocidade;
    const raioAtaque = jog.noTanque ? 3.4 : 2.3;
    const u = d.g.userData;
    if (d.yeti) { atualizarPeGrande(d, dt, alvo, dx, dz, dist); continue; }
    if (d.bicho) { atualizarBicho(d, dt, alvo, dx, dz, dist); continue; }
    if (d.chao) { atualizarSoldado(d, dt, alvo, dx, dz, dist); continue; }
    if (dist > BASE.distanciaMaximaRobo && d.estado !== 'golpe' && d.estado !== 'rasante') {
      const a = jog.yaw + Math.PI + (Math.random() - 0.5) * 3.2, R = 24 + Math.random() * 5;
      d.pos.set(alvo.x + Math.sin(a) * R, 5 + Math.random() * 2, alvo.z + Math.cos(a) * R);
      d.vel.set(0, 0, 0); d.estado = 'vindo'; d.espera = 0.6 + Math.random() * 0.8; d.t = 0;
      continue;
    }
    if (d.classe === 'serra') {
      // robô-serra: fica rodeando de longe, mira (o olho pisca) e passa voando reto pelo alvo
      const sr = d.estado === 'mirando' || d.estado === 'rasante';
      u.disco.rotation.y += dt * (sr ? 40 : 14);
      if (d.estado === 'vindo') {
        d.ang += dt * 0.8; d.espera -= dt;
        const R = 9.5, px = alvo.x + Math.cos(d.ang) * R, pz = alvo.z + Math.sin(d.ang) * R;
        const ex = px - d.pos.x, ez = pz - d.pos.z, ed = Math.hypot(ex, ez) || 1;
        d.vel.x += ((ex / ed) * v - d.vel.x) * Math.min(1, dt * 2.5);
        d.vel.z += ((ez / ed) * v - d.vel.z) * Math.min(1, dt * 2.5);
        d.vel.y += ((alvo.y + 1.5 - d.pos.y) * 1.5 - d.vel.y) * Math.min(1, dt * 3);
        u.olhoMat.color.set(0xff3030);
        if (dist < R + 3.5 && d.espera <= 0) { d.estado = 'mirando'; d.t = 0.62; tocar.serra(dist); }
      } else if (d.estado === 'mirando') {
        d.vel.x *= Math.max(0, 1 - dt * 6); d.vel.z *= Math.max(0, 1 - dt * 6);
        d.vel.y += ((alvo.y - d.pos.y) * 4 - d.vel.y) * Math.min(1, dt * 5);             // desce até a altura do alvo
        u.olhoMat.color.set(Math.sin(d.t * 42) > 0 ? 0xffffff : 0xff3030);
        if (d.t <= 0) { const sp = v * 2.9; d.estado = 'rasante'; d.t = (dist + 5) / sp; d.golpeFeito = false; d.vel.set(dx / dist * sp, 0, dz / dist * sp); }
      } else if (d.estado === 'rasante') {
        u.olhoMat.color.set(0xffffff);
        if (!d.golpeFeito && dist < (jog.noTanque ? 2.9 : 1.8) && Math.abs(d.pos.y - alvo.y) < 1.5) {
          d.golpeFeito = true;
          if (jog.noTanque) danoTanque(ini.dano * 0.8); else danoJogador(ini.dano);
          soltarFaiscas(d.pos, 5, 0xffd27a, 4);
        }
        if (d.t <= 0) { d.estado = 'recuando'; d.t = 0.9; d.vel.multiplyScalar(0.25); d.vel.y = 1.8; }
      } else if (d.estado === 'recuando') {
        u.olhoMat.color.set(0xff3030);
        if (d.t <= 0) { d.estado = 'vindo'; d.espera = 0.5 + Math.random() * 0.7; }
      }
    } else if (d.estado === 'vindo') {
      d.ang += dt * 0.6;
      const px = alvo.x + Math.cos(d.ang) * (raioAtaque - 0.5), pz = alvo.z + Math.sin(d.ang) * (raioAtaque - 0.5);
      const ex = px - d.pos.x, ez = pz - d.pos.z, ed = Math.hypot(ex, ez) || 1;
      d.vel.x += ((ex / ed) * v - d.vel.x) * Math.min(1, dt * 2.5);
      d.vel.z += ((ez / ed) * v - d.vel.z) * Math.min(1, dt * 2.5);
      d.vel.y += ((alvo.y + 0.3 - d.pos.y) * 1.5 - d.vel.y) * Math.min(1, dt * 3);
      u.braçoE.rotation.x = u.braçoD.rotation.x = 0;
      d.telaMat.color.set(0x3cff9a);
      if (dist < raioAtaque + 0.3) { d.estado = 'preparando'; d.t = 0.5; tocar.lamina(dist); }
    } else if (d.estado === 'preparando') {
      const perto = dist < raioAtaque - 0.6 ? 0 : 0.85;
      d.vel.x += ((dx / dist) * v * perto - d.vel.x) * Math.min(1, dt * 6); d.vel.z += ((dz / dist) * v * perto - d.vel.z) * Math.min(1, dt * 6); d.vel.y *= Math.max(0, 1 - dt * 6);
      u.braçoE.rotation.x = u.braçoD.rotation.x = -1.4 * (1 - d.t / 0.5);
      d.telaMat.color.set(Math.sin(d.t * 40) > 0 ? 0xff4040 : 0xffa040);
      if (d.t <= 0) { d.estado = 'golpe'; d.t = 0.2; d.golpeFeito = false; d.vel.set(dx / dist * v * 2.4, 0, dz / dist * v * 2.4); }
    } else if (d.estado === 'golpe') {
      u.braçoE.rotation.x = u.braçoD.rotation.x = 0.9;
      if (!d.golpeFeito && dist < raioAtaque + 0.5) {
        d.golpeFeito = true;
        if (jog.noTanque) danoTanque(ini.dano * 0.8); else danoJogador(ini.dano);
        soltarFaiscas(d.pos, 4, 0x9fe8ff, 3);
      }
      if (d.t <= 0) { d.estado = 'recuando'; d.t = 0.9; d.vel.set(-dx / dist * v, 1.2, -dz / dist * v); }
    } else if (d.estado === 'recuando') {
      d.vel.y -= dt * 1.5;
      u.braçoE.rotation.x = u.braçoD.rotation.x = 0;
      if (d.t <= 0) { d.estado = 'vindo'; if (Math.random() < 0.3) tocar.robo(dist); }
    }
    // separação entre eles (não se embolam)
    for (const o of drones) {
      if (o === d || !o.ativo) continue;
      const sx = d.pos.x - o.pos.x, sz = d.pos.z - o.pos.z, sd = Math.hypot(sx, sz);
      if (sd < 1.5 && sd > 0.001) { d.vel.x += sx / sd * dt * 6; d.vel.z += sz / sd * dt * 6; }
    }
    d.pos.addScaledVector(d.vel, dt);
    d.pos.y = THREE.MathUtils.clamp(d.pos.y, 0.9, 7) + Math.sin(d.bob) * 0.004;
    mundo.desviar(d.pos, d.classe === 'serra' ? 0.62 : 0.55, d.pos.y - 0.45);
    if (!jog.noTanque) {                                                  // o voador encosta e passa ao lado: não entra na câmera
      const ex = d.pos.x - jog.pos.x, ez = d.pos.z - jog.pos.z, ed = Math.hypot(ex, ez) || 0.01, livre = d.classe === 'serra' ? 1.05 : 0.95;
      if (ed < livre) { d.pos.x = jog.pos.x + ex / ed * livre; d.pos.z = jog.pos.z + ez / ed * livre; }
    }
    if (d.classe === 'serra') {
      if (d.estado === 'rasante') d.g.rotation.y = Math.atan2(-d.vel.x, -d.vel.z); else d.g.rotation.y = Math.atan2(-dx, -dz);
      d.g.rotation.z = THREE.MathUtils.clamp(-d.vel.x * 0.03, -0.3, 0.3);
      if (d.flash > 0) { d.flash -= dt; u.olhoMat.color.set(0xffffff); }
    } else {
      d.g.rotation.y = Math.atan2(-dx, -dz);
      d.g.rotation.z = -d.vel.x * 0.03;
      u.anel.rotation.y += dt * 8;
      if (d.flash > 0) { d.flash -= dt; d.telaMat.color.set(0xffffff); }
    }
  }
}

// ---------------------------------------------------------------- tiros dos inimigos (desentupidores do chefe da fase 2)
const _olharPara = new THREE.Vector3();
function lancarDesentupidor(c, mao, dist) {
  const u = c.g.userData, des = mao === 0 ? u.desD : u.desE, cd = fase.chefeDados;
  c.g.updateMatrixWorld(true);
  const origem = des.getWorldPosition(new THREE.Vector3());
  des.visible = false; c.rearmar = 0.6;
  // mira onde o alvo vai estar daqui a pouco (metade do caminho): quem corre para o lado escapa
  const vel = cd.velocidadeTiro * (c.fase2 ? 1.15 : 1), tempo = dist / vel;
  const noT = jog.noTanque;
  const vx = noT ? -Math.sin(tanque.rumo) * tanque.vel : jog.vx, vz = noT ? -Math.cos(tanque.rumo) * tanque.vel : jog.vz;
  const alvo = tmpV.set((noT ? tanque.pos.x : jog.pos.x) + vx * tempo * 0.5, noT ? 1.9 : 1.0, (noT ? tanque.pos.z : jog.pos.z) + vz * tempo * 0.5);
  const v = alvo.sub(origem).normalize().multiplyScalar(vel);
  const g = criarDesentupidor(); g.scale.setScalar(1.7); g.position.copy(origem);
  g.lookAt(_olharPara.copy(origem).sub(v));                    // a ventosa (lado -z) vai na frente
  cena.add(g); sombra(g);
  tirosInimigos.push({ g, v: v.clone(), vida: 3.5, preso: 0, dano: cd.dano });
  tocar.lancar(dist);
}
function atualizarTirosInimigos(dt) {
  for (let i = tirosInimigos.length - 1; i >= 0; i--) {
    const p = tirosInimigos[i], pos = p.g.position;
    let fim = false;
    if (p.preso > 0) { p.preso -= dt; fim = p.preso <= 0; }                // fincado no chão ou na pedra: some logo depois
    else {
      pos.addScaledVector(p.v, dt); if (!p.laser) p.g.rotateZ(dt * 10); p.vida -= dt; if (p.livre > 0) p.livre -= dt;
      const noT = jog.noTanque, ax = noT ? tanque.pos.x : jog.pos.x, az = noT ? tanque.pos.z : jog.pos.z;
      if (Math.hypot(pos.x - ax, pos.z - az) < (noT ? 2.9 : p.laser ? 0.8 : 1.1) && pos.y < (noT ? 3.4 : 2.2)) {
        if (noT) danoTanque(p.dano * 1.3); else danoJogador(p.dano);
        soltarFaiscas(pos, 6, 0xff6a5a, 5); if (p.laser) tocar.impacto(); else tocar.ploc(0); fim = true;
      } else {
        let bateu = pos.y <= 0.28;
        if (!bateu && !(p.livre > 0)) for (const o of mundo.obstaculos) {  // pedra grande e árvore grossa servem de escudo
          if (!o.ativo || o.t !== 'c') continue;
          if (Math.hypot(pos.x - o.ax, pos.z - o.az) < o.r + 0.3 && pos.y < (o.alt ?? o.r * 1.45)) { bateu = true; break; }
        }
        if (bateu && p.laser) { soltarFaiscas(pos, 3, 0xff9a5a, 3, 0.16); fim = true; }
        else if (bateu) { p.preso = 1.5; pos.y = Math.max(pos.y, 0.28); soltarFaiscas(pos, 3, 0xffe0a0, 3, 0.2); tocar.ploc(camera.position.distanceTo(pos)); }
        else if (p.vida <= 0) fim = true;
      }
    }
    if (fim) { cena.remove(p.g); tirosInimigos.splice(i, 1); }
  }
}

// ---------------------------------------------------------------- chefe
const RAIO_CHEFE = { privada: 1.25, caixaSom: 1.35, lanternas: 1.4, cabeca: 0.95, espadachim: 1.0 };      // largura do corpo contra as pedras
function atualizarChefe(dt) {
  const c = chefe, A = D.arena, cd = fase.chefeDados;
  if (c.estado === 'derrotado') {
    c.t -= dt;
    if (fase.chefeTipo === 'cabeca') {                      // a cabeça cai girando e o corpo tomba de costas
      const h = c.cab;
      for (const m of c.miras) m.visible = false;
      h.position.y = Math.max(0.75, h.position.y - dt * 3.4); h.rotation.z += dt * 3; h.rotation.y += dt * 4; h.userData.jatoMat.opacity = 0;
      h.userData.telaMat.color.setRGB(0.3 + Math.random() * 0.5, 0.3, 0.3);
      c.g.rotation.x = Math.min(1.5, (2.2 - c.t) * (2.2 - c.t) * 0.6);
      if (!c.tombou && c.g.rotation.x >= 1.5) { c.tombou = true; tocar.bracoCai(); jog.tremor = Math.max(jog.tremor, 0.4); }
      if (Math.random() < dt * 14) soltarFaiscas(tmpV.set(h.position.x + (Math.random() - 0.5), h.position.y + Math.random(), h.position.z + (Math.random() - 0.5)), 5, 0x7ffcf0, 6, 0.4);
      if (c.t <= 0 && c.g.visible) { explosao(tmpV.set(h.position.x, 1.2, h.position.z), 3.5); explosao(tmpV.set(c.pos.x, 1.8, c.pos.z), 3.5); c.g.visible = false; h.visible = false; vitoria(); }
      return;
    }
    c.anelAviso.visible = false; c.estrelas.visible = false;
    if (fase.chefeTipo === 'caixaSom' || fase.chefeTipo === 'espadachim' || fase.chefeTipo === 'lanternas') {                    // os gigantes e o espadachim caem de costas
      c.g.rotation.x = Math.min(1.5, (2.2 - c.t) * (2.2 - c.t) * 0.55);
      if (!c.tombou && c.g.rotation.x >= 1.5) { c.tombou = true; tocar.bracoCai(); jog.tremor = Math.max(jog.tremor, 0.5); }
    } else { c.g.rotation.y += dt * 6; c.pos.y = Math.max(0, c.pos.y - dt * 1.2); }
    if (Math.random() < dt * 14) soltarFaiscas(tmpV.set(c.pos.x + (Math.random() - 0.5) * 2, c.pos.y + 1 + Math.random() * 3, c.pos.z + (Math.random() - 0.5) * 2), 5, 0xd9a3ff, 6, 0.4);
    if (c.t <= 0 && c.g.visible) { explosao(tmpV.set(c.pos.x, 1.8, c.pos.z), 4); c.g.visible = false; vitoria(); }
    return;
  }
  const naArena = Math.hypot(jog.pos.x - A.x, jog.pos.z - A.z) < A.r - 3;
  if (c.estado === 'aguardando') {
    if (!naArena) return;
    c.ativo = true; c.estado = 'entrada'; c.t = 2.4; c.g.visible = true;
    jog.chefeCp = true; atualizarMarcos(); salvarPartida();
    $('chefe').classList.remove('oculto'); $('nomeChefe').textContent = c.nome.toUpperCase();
    aviso(c.nome + '!', 2.2);
    if (fase.chefeTipo === 'lanternas') dica('Quando as lanternas acenderem, olhe para o lado ou fique atrás de uma pedra. Depois vem o soco: saia do círculo vermelho!', 9, 'chefe');
    else if (fase.chefeTipo === 'espadachim') dica('Linhas vermelhas: ele vai atirar laser, corra para o lado. Espada levantada: ele vai girar, corra para longe!', 9, 'chefe');
    else if (fase.chefeTipo === 'cabeca') dica('A cabeça dele sai voando e atira laser. Quando aparecerem as linhas vermelhas, corra para o lado ou fique atrás de uma pedra!', 9, 'chefe');
    else if (fase.chefeTipo === 'caixaSom') dica('Ele solta ondas de som pelo chão. Corra para a abertura da onda ou fique atrás de uma pedra!', 9, 'chefe');
    else if (fase.chefeTipo === 'privada') dica('Quando a lente dele piscar, ele vai lançar os desentupidores. Corra para o lado ou se esconda atrás de uma pedra!', 8, 'chefe');
    else dica('Quando a tela dele ficar VERMELHA, ele vai avançar. Corra para o lado! Depois ele fica tonto.', 7, 'chefe');
    tocar.aviso();
    // os robôs que ficaram vivos no caminho vêm junto para a luta (passar correndo por eles não adianta)
  }
  const alvoX = jog.noTanque ? tanque.pos.x : jog.pos.x, alvoZ = jog.noTanque ? tanque.pos.z : jog.pos.z;
  const dx = alvoX - c.pos.x, dz = alvoZ - c.pos.z, dist = Math.hypot(dx, dz) || 0.001;
  if (c.estado !== c.estadoAnt) {
    const parou = c.estado === 'tonto' || c.estado === 'esfriando' || c.estado === 'cansada';
    if (parou && jog.municao < 40 && !jog.noTanque) { const k = Math.min(0.5, 3 / dist); criarDrop(alvoX - dx * k, alvoZ - dz * k); criarDrop(alvoX - dx * k + 1.1, alvoZ - dz * k + 0.8); aviso('Caiu munição perto de você!', 1.6, true); }
    c.estadoAnt = c.estado;
  }
  c.t -= dt;
  if (fase.chefeTipo === 'privada') { logicaPrivada(c, dt, A, naArena, alvoX, alvoZ, dx, dz, dist); barraDoChefe(); return; }
  if (fase.chefeTipo === 'caixaSom') { logicaCaixaSom(c, dt, A, naArena, alvoX, alvoZ, dx, dz, dist); barraDoChefe(); return; }
  if (fase.chefeTipo === 'cabeca') { logicaCabeca(c, dt, A, naArena, alvoX, alvoZ, dx, dz, dist); barraDoChefe(); return; }
  if (fase.chefeTipo === 'espadachim') { logicaEspadachim(c, dt, A, naArena, alvoX, alvoZ, dx, dz, dist); barraDoChefe(); return; }
  if (fase.chefeTipo === 'lanternas') { logicaLanternas(c, dt, A, naArena, alvoX, alvoZ, dx, dz, dist); barraDoChefe(); return; }
  const ux = c.g.userData;
  const corTela = ux.telaMat.color;
  if (ux.chiado) ux.chiado.offset.set(Math.random(), Math.random());   // chiado da TV
  c.estrelas.visible = c.estado === 'tonto';
  c.anelAviso.visible = c.estado === 'aviso';
  let olhar = true;

  if (c.estado === 'entrada') {
    c.pos.y += (0.5 - c.pos.y) * Math.min(1, dt * 2);
    corTela.set(0xb45cff);
    if (c.t <= 0) { c.estado = 'rondando'; c.t = 2.5; }
  } else if (!naArena && jog.pos.distanceTo(tmpV.set(A.x, 0, A.z)) > A.r + 1) {
    // jogador saiu da arena: o chefe espera no meio
    c.pos.x += (A.x - c.pos.x) * dt; c.pos.z += (A.z - c.pos.z) * dt;
    if (c.estado !== 'rondando') { c.estado = 'rondando'; c.t = 2; }
    c.t = Math.max(c.t, 1);
  } else if (c.estado === 'rondando') {
    corTela.set(0xb45cff);
    c.ang += dt * (c.fase2 ? 0.7 : 0.5);
    const r = 10;
    const px = alvoX + Math.cos(c.ang) * r, pz = alvoZ + Math.sin(c.ang) * r;
    const ex = px - c.pos.x, ez = pz - c.pos.z, ed = Math.hypot(ex, ez) || 1;
    const vel = Math.min(5.5, ed * 1.5);
    c.pos.x += ex / ed * vel * dt; c.pos.z += ez / ed * vel * dt;
    c.pos.y = 0.5 + Math.sin(performance.now() * 0.003) * 0.25;
    ux.braçoE.rotation.x = ux.braçoD.rotation.x = Math.sin(performance.now() * 0.004) * 0.2;
    if (c.t <= 0) { c.estado = 'aviso'; c.t = c.fase2 ? 0.8 : 1.05; tocar.aviso(); }
  } else if (c.estado === 'aviso') {
    corTela.set(Math.sin(c.t * 30) > 0 ? 0xff2a2a : 0xff8a2a);
    ux.braçoE.rotation.x = ux.braçoD.rotation.x = -1.6;
    c.anelAviso.scale.setScalar(1 + (1 - c.t) * 0.5);
    c.pos.x += (Math.random() - 0.5) * 0.05;
    if (c.t <= 0) {
      c.dir.set(dx / dist, 0, dz / dist);
      const vel = cd.velocidadeInvestida * (c.fase2 ? 1.15 : 1);
      c.vel = vel; c.estado = 'investida'; c.t = (dist + 6) / vel; c.acertou = false;
      tocar.investida();
    }
  } else if (c.estado === 'investida') {
    olhar = false;
    corTela.set(0xff2a2a);
    ux.braçoE.rotation.x = ux.braçoD.rotation.x = 0.8;
    c.pos.addScaledVector(c.dir, c.vel * dt);
    if (!c.acertou && dist < (jog.noTanque ? 3.1 : 1.9)) {
      c.acertou = true;
      if (jog.noTanque) danoTanque(cd.dano * 1.3); else danoJogador(cd.dano);
    }
    if (c.t <= 0) {
      c.investidas++;
      if (c.fase2 && c.investidas % 2 === 1) { c.estado = 'aviso'; c.t = 0.65; tocar.aviso(); }
      else { c.estado = 'tonto'; c.t = 1.9; dica('Ele ficou tonto! Atire agora!', 3, 'tonto'); }
    }
  } else if (c.estado === 'tonto') {
    corTela.setHSL((performance.now() * 0.001) % 1, 0.8, 0.6);
    c.estrelas.rotation.y += dt * 5;
    ux.cabeca.rotation.z = Math.sin(performance.now() * 0.01) * 0.25;
    c.pos.y = 0.2;
    if (c.t <= 0) { ux.cabeca.rotation.z = 0; c.estado = 'rondando'; c.t = c.fase2 ? 2.2 : 3.2; }
  }
  chefeNaArena(c, A);
  if (olhar) c.g.rotation.y = Math.atan2(-dx, -dz);
  else c.g.rotation.y = Math.atan2(-c.dir.x, -c.dir.z);
  if (c.flash > 0) { c.flash -= dt; corTela.set(0xffffff); }
  barraDoChefe();
}
function barraDoChefe() { $('barraChefe').firstElementChild.style.width = (Math.max(0, chefe.energia) / chefe.max * 100) + '%'; }
function chefeNaArena(c, A) {
  const ax = c.pos.x - A.x, az = c.pos.z - A.z, ad = Math.hypot(ax, az);
  if (ad > A.r - 2) { c.pos.x = A.x + ax / ad * (A.r - 2); c.pos.z = A.z + az / ad * (A.r - 2); }
}

// Chefe da fase 4, TV Man de Cabeça Destacável. O corpo anda devagar com a cabeça no lugar e as torretas dão um disparo.
// Depois a cabeça se solta e voa em volta do jogador: para, mira (duas linhas vermelhas) e dispara os lasers. Enquanto voa,
// ela desvia de um tiro de vez em quando. Depois de três rajadas a cabeça cansa, desce e fica fácil de acertar; aí volta ao corpo.
function destinoCabeca(c, A, alvoX, alvoZ) {
  const h = c.cab, atual = Math.atan2(h.position.z - alvoZ, h.position.x - alvoX);
  const ang = atual + (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 1.2), R = 9.5 + Math.random() * 4;
  c.dest.set(alvoX + Math.cos(ang) * R, 0, alvoZ + Math.sin(ang) * R);
  const ax = c.dest.x - A.x, az = c.dest.z - A.z, ad = Math.hypot(ax, az);
  if (ad > A.r - 3.5) { c.dest.x = A.x + ax / ad * (A.r - 3.5); c.dest.z = A.z + az / ad * (A.r - 3.5); }
}
function encaixarCabeca(c) {
  const u = c.g.userData, h = c.cab;
  h.position.set(c.pos.x, c.pos.y + u.alturaCabeca, c.pos.z); h.rotation.set(0, c.g.rotation.y, 0);
  c.esf = c.esfJunto; c.atirou = false; c.rajadas = 0; c.desvioT = 0;
  for (const m of c.miras) m.visible = false;
  u.bracoE.rotation.set(0, 0, 0); u.bracoD.rotation.set(0, 0, 0); u.tronco.rotation.x = 0;
}
function laserDaTorreta(c, i, alvoX, alvoZ, frente) {
  const h = c.cab, cd = fase.chefeDados;
  h.updateMatrixWorld(true);
  const origem = h.localToWorld(new THREE.Vector3().copy(h.userData.bocas[i]));
  const noT = jog.noTanque, tempo = Math.hypot(alvoX - origem.x, alvoZ - origem.z) / cd.velocidadeTiro;
  const vx = noT ? -Math.sin(tanque.rumo) * tanque.vel : jog.vx, vz = noT ? -Math.cos(tanque.rumo) * tanque.vel : jog.vz;
  // cada torreta mira um pouco à frente de quem está correndo, mas não tudo: quem muda de direção escapa
  const alvo = _vL.set(alvoX + vx * tempo * frente, noT ? 1.9 : 1.15, alvoZ + vz * tempo * frente);
  const v = alvo.sub(origem).normalize().multiplyScalar(cd.velocidadeTiro);
  const g = criarTiroLaser(); g.position.copy(origem); g.lookAt(_olharPara.copy(origem).add(v));
  cena.add(g);
  tirosInimigos.push({ g, v: v.clone(), vida: 3, preso: 0, dano: cd.dano, laser: true, livre: 0.14 });
  soltarFaiscas(origem, 2, 0xff8a4a, 2, 0.14);
}
function desviarCabeca(c) {
  const h = c.cab, ax = h.position.x - jog.pos.x, az = h.position.z - jog.pos.z, ad = Math.hypot(ax, az) || 1, lado = Math.random() < 0.5 ? -1 : 1;
  c.desvX = -az / ad * lado; c.desvZ = ax / ad * lado;
  c.desvioT = 0.26; c.esquiva = c.fase2 ? 2.0 : 2.6;
  tocar.desvio();
  dica('A cabeça desvia de alguns tiros. Continue atirando: ela não desvia de todos.', 4.5, 'desvio');
}
function logicaCabeca(c, dt, A, naArena, alvoX, alvoZ, dx, dz, dist) {
  const u = c.g.userData, h = c.cab, hu = h.userData, cd = fase.chefeDados, agora = performance.now() * 0.001, e2 = c.fase2;
  let passo = 0, mirando = false, jato = 0, cansada = false, corpoLigado = true;
  h.visible = c.g.visible;
  c.estrelas.visible = c.estado === 'cansada'; c.anelAviso.visible = false;
  if (c.estrelas.visible) c.estrelas.rotation.y += dt * 5;
  hu.chiado.offset.set(Math.random(), Math.random());
  if (c.esquiva > 0) c.esquiva -= dt;
  const alturaAlvo = jog.noTanque ? 2.2 : 1.2;
  const olhar = (k = 8) => {
    const ax = alvoX - h.position.x, az = alvoZ - h.position.z, ad = Math.hypot(ax, az) || 0.001;
    let dy = Math.atan2(-ax, -az) - h.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    h.rotation.y += dy * Math.min(1, dt * k);
    h.rotation.x += (Math.atan2(alturaAlvo - h.position.y, ad) - h.rotation.x) * Math.min(1, dt * k);
    h.rotation.z += (0 - h.rotation.z) * Math.min(1, dt * 6);
  };
  const corpoOlha = () => { let dy = Math.atan2(-dx, -dz) - c.g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.g.rotation.y += dy * Math.min(1, dt * 3); };
  const naCabeca = () => { h.position.set(c.pos.x, c.pos.y + u.alturaCabeca, c.pos.z); };
  const dentro = () => {
    const ax = h.position.x - A.x, az = h.position.z - A.z, ad = Math.hypot(ax, az);
    if (ad > A.r - 2.5) { h.position.x = A.x + ax / ad * (A.r - 2.5); h.position.z = A.z + az / ad * (A.r - 2.5); }
  };
  const foraDaArena = !naArena && Math.hypot(jog.pos.x - A.x, jog.pos.z - A.z) > A.r + 1;

  if (c.estado === 'entrada') {
    // desce do céu e pousa com um baque
    if (c.pos.y > 0) {
      c.vy -= 30 * dt; c.pos.y += c.vy * dt;
      if (c.pos.y <= 0) {
        c.pos.y = 0; c.vy = 0; jog.tremor = Math.max(jog.tremor, 0.45); tocar.pisada(0);
        for (let i = 0; i < 8; i++) mundo.soltarChama(c.pos.x + Math.cos(i * 0.8) * 1.6, 0.3, c.pos.z + Math.sin(i * 0.8) * 1.6, 2, 1.1, 'poeira');
      }
    }
    corpoOlha(); naCabeca(); h.rotation.set(0, c.g.rotation.y, 0);
    if (c.t <= 0 && c.pos.y <= 0) { c.estado = 'andando'; c.t = 3.4; c.atirou = false; c.rajadas = 0; c.esf = c.esfJunto; }
  } else if (c.estado === 'andando') {
    // cabeça no corpo: anda na direção do jogador e as torretas dão um disparo
    corpoOlha();
    if (dist > 9 && !foraDaArena) { const v = e2 ? 2.9 : 2.3, p = v * dt; c.pos.x += dx / dist * p; c.pos.z += dz / dist * p; passo = v; chefeNaArena(c, A); }
    naCabeca(); olhar(6);
    if (!c.atirou && c.t <= 2.0 && !foraDaArena) {
      mirando = true;
      if (c.t <= 1.15) { c.atirou = true; laserDaTorreta(c, 0, alvoX, alvoZ, 0.25); laserDaTorreta(c, 1, alvoX, alvoZ, 0.5); tocar.laserTiro(dist); }
    }
    if (c.t <= 0) {
      if (foraDaArena) c.t = 1;                                  // o jogador saiu da arena: espera com a cabeça no lugar
      else { c.estado = 'soltando'; c.t = 0.9; tocar.cabecaSolta(); soltarFaiscas(tmpV.set(c.pos.x, u.alturaPescoco, c.pos.z), 8, 0x7ffcf0, 4, 0.3); }
    }
  } else if (c.estado === 'soltando') {
    corpoLigado = false; jato = 1;
    h.position.y += (u.alturaCabeca + 1.5 - h.position.y) * Math.min(1, dt * 4); olhar(6);
    if (c.t <= 0) { c.estado = 'voando'; c.rajadas = 0; destinoCabeca(c, A, alvoX, alvoZ); }
  } else if (c.estado === 'voando') {
    corpoLigado = false; jato = 1;
    const ex = c.dest.x - h.position.x, ez = c.dest.z - h.position.z, ed = Math.hypot(ex, ez), vel = cd.velocidade * (e2 ? 1.25 : 1);
    if (c.desvioT > 0) { c.desvioT -= dt; h.position.x += c.desvX * 15 * dt; h.position.z += c.desvZ * 15 * dt; h.rotation.z = c.desvX * 0.5; }
    else if (ed > 0.8) { const p = Math.min(ed, vel * dt); h.position.x += ex / ed * p; h.position.z += ez / ed * p; }
    else if (!foraDaArena) { c.estado = 'mirando'; c.t = e2 ? 0.78 : 0.98; c.salva = 0; tocar.laserMira(Math.hypot(alvoX - h.position.x, alvoZ - h.position.z)); }
    dentro();
    h.position.y += (3.1 + Math.sin(agora * 2.1) * 0.35 - h.position.y) * Math.min(1, dt * 3); olhar(7);
  } else if (c.estado === 'mirando') {
    // parada no ar: as linhas vermelhas mostram para onde ela vai atirar
    corpoLigado = false; jato = 1; mirando = c.salva === 0; olhar(10);
    h.position.y += (3.0 - h.position.y) * Math.min(1, dt * 3);
    if (c.t <= 0) {
      const dh = Math.hypot(alvoX - h.position.x, alvoZ - h.position.z);
      laserDaTorreta(c, 0, alvoX, alvoZ, 0.25); laserDaTorreta(c, 1, alvoX, alvoZ, 0.5); tocar.laserTiro(dh);
      c.salva++;
      if (e2 && c.salva < 2) c.t = 0.34;                          // segunda etapa: duas salvas seguidas
      else {
        c.rajadas++;
        if (c.rajadas >= 3) {
          c.estado = 'cansada'; c.t = e2 ? 3.4 : 4.2; tocar.robo && tocar.robo();
          if (jog.municao < 20 && !jog.noTanque) { criarDrop(h.position.x + (jog.pos.x - h.position.x) * 0.4, h.position.z + (jog.pos.z - h.position.z) * 0.4); aviso('Caiu munição!', 1.2, true); }
          dica('A cabeça cansou! Atire agora, antes que ela volte para o corpo.', 4.5, 'cansada');
        } else { c.estado = 'voando'; destinoCabeca(c, A, alvoX, alvoZ); }
      }
    }
  } else if (c.estado === 'cansada') {
    // jatos quentes: desce, balança e solta fumaça. É a hora de atirar.
    corpoLigado = false; cansada = true; jato = 0.25 + Math.sin(agora * 30) * 0.15;
    h.position.y += (1.55 + Math.sin(agora * 3.1) * 0.12 - h.position.y) * Math.min(1, dt * 2.2);
    h.rotation.z = Math.sin(agora * 2.4) * 0.22; h.rotation.x += (0.12 - h.rotation.x) * Math.min(1, dt * 4); h.rotation.y += dt * 0.5;
    if (Math.random() < dt * 9) mundo.soltarChama(h.position.x + (Math.random() - 0.5) * 0.8, h.position.y + 0.6, h.position.z + (Math.random() - 0.5) * 0.8, 1.5, 1.2, 'fumaca');
    if (c.t <= 0) { c.estado = 'voltando'; tocar.robo && tocar.robo(); }
  } else if (c.estado === 'voltando') {
    corpoLigado = false; jato = 1;
    const tx = c.pos.x, ty = c.pos.y + u.alturaCabeca, tz = c.pos.z;
    const ex = tx - h.position.x, ey = ty - h.position.y, ez = tz - h.position.z, ed = Math.hypot(ex, ey, ez);
    let dy = c.g.rotation.y - h.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    h.rotation.y += dy * Math.min(1, dt * 6); h.rotation.x *= 1 - Math.min(1, dt * 6); h.rotation.z *= 1 - Math.min(1, dt * 6);
    if (ed > 0.35) { const p = Math.min(ed, 11 * dt); h.position.x += ex / ed * p; h.position.y += ey / ed * p; h.position.z += ez / ed * p; }
    else {
      encaixarCabeca(c); c.estado = 'andando'; c.t = e2 ? 2.7 : 3.4; tocar.cabecaEncaixa();
      soltarFaiscas(tmpV.set(c.pos.x, u.alturaPescoco, c.pos.z), 8, 0x7ffcf0, 4, 0.3);
    }
  }

  // onde o tiro acerta: com a cabeça solta, só ela vale (o corpo fica desligado)
  const solta = !corpoLigado;
  if (solta) { c.esf = c.esfSolta; const e = c.esfSolta[0]; e.dx = h.position.x - c.pos.x; e.dy = h.position.y - c.pos.y; e.dz = h.position.z - c.pos.z; }
  else c.esf = c.esfJunto;
  c.alvoV.copy(h.position);

  // linhas de mira das torretas
  for (let i = 0; i < 2; i++) {
    const m = c.miras[i]; m.visible = mirando && c.g.visible;
    if (!m.visible) continue;
    h.updateMatrixWorld(true);
    m.position.copy(hu.bocas[i]); h.localToWorld(m.position);
    tmpV.set(alvoX, alturaAlvo - 0.5, alvoZ); m.lookAt(tmpV); m.scale.set(1, 1, m.position.distanceTo(tmpV));       // aponta para o peito, para a linha não tapar a visão
    m.material.opacity = 0.45 + 0.3 * Math.abs(Math.sin(agora * 9));
  }
  // luzes: tela, olhos, ponta das torretas, jato e a faixa de luz do corpo
  if (c.flash > 0) { c.flash -= dt; hu.telaMat.color.set(0xffffff); }
  else if (cansada) hu.telaMat.color.setRGB(0.75 + Math.sin(agora * 17) * 0.15, 0.42, 0.12);
  else hu.telaMat.color.set(e2 ? 0x58b6ff : 0x3fd8cf);
  hu.olhoMat.color.set(mirando ? 0xff3a2a : cansada ? 0x6a4a2a : 0xeafffb);
  hu.torreMat.color.set(mirando ? 0xff4a30 : 0x7a1a12);
  hu.jatoMat.opacity += (jato * 0.9 - hu.jatoMat.opacity) * Math.min(1, dt * 8);
  u.luzMat.color.set(corpoLigado ? 0x3df0e0 : 0x12403c);
  // corpo: anda com a cabeça no lugar; sem ela, fica parado de braços caídos e o tronco inclinado
  c.andar = (c.andar || 0) + passo * dt * 1.5;
  const sw = passo > 0 ? Math.sin(c.andar * 2.2) * 0.5 : 0;
  u.pernaE.rotation.x += (sw - u.pernaE.rotation.x) * Math.min(1, dt * 10); u.pernaD.rotation.x += (-sw - u.pernaD.rotation.x) * Math.min(1, dt * 10);
  const cai = corpoLigado ? 0 : 0.16;
  u.tronco.rotation.x += (-cai - u.tronco.rotation.x) * Math.min(1, dt * 4);
  u.bracoE.rotation.x += ((corpoLigado ? -sw * 0.6 : 0.18) - u.bracoE.rotation.x) * Math.min(1, dt * 6);
  u.bracoD.rotation.x += ((corpoLigado ? sw * 0.6 : 0.18) - u.bracoD.rotation.x) * Math.min(1, dt * 6);
  if (!corpoLigado && Math.random() < dt * 5) soltarFaiscas(tmpV.set(c.pos.x, u.alturaPescoco + 0.1, c.pos.z), 1, 0x7ffcf0, 2, 0.14);
}

// Chefe da fase 5, TV Man Espadachim. Anda atrás do jogador e alterna dois ataques: os lasers dos ombros (as linhas
// vermelhas avisam) e o giro da espada (ele levanta a espada, o círculo vermelho no chão mostra até onde ela chega e
// ele vem girando). Depois do giro a espada fica presa no chão: é a hora de atirar. Em seguida ele se defende: a espada
// fica azul, aparece o escudo e os tiros voltam para quem atirou. Na segunda etapa anda mais rápido e gira duas vezes.
function laserDoOmbro(c, i, alvoX, alvoZ, frente) {
  const cd = fase.chefeDados;
  c.g.updateMatrixWorld(true);
  const origem = c.g.localToWorld(new THREE.Vector3().copy(c.g.userData.bocas[i]));
  const noT = jog.noTanque, tempo = Math.hypot(alvoX - origem.x, alvoZ - origem.z) / cd.velocidadeTiro;
  const vx = noT ? -Math.sin(tanque.rumo) * tanque.vel : jog.vx, vz = noT ? -Math.cos(tanque.rumo) * tanque.vel : jog.vz;
  const alvo = _vL.set(alvoX + vx * tempo * frente, noT ? 1.9 : 1.15, alvoZ + vz * tempo * frente);
  const v = alvo.sub(origem).normalize().multiplyScalar(cd.velocidadeTiro);
  const g = criarTiroLaser(); g.position.copy(origem); g.lookAt(_olharPara.copy(origem).add(v));
  cena.add(g);
  tirosInimigos.push({ g, v: v.clone(), vida: 3, preso: 0, dano: cd.dano, laser: true, livre: 0.14 });
  soltarFaiscas(origem, 2, 0xff8a4a, 2, 0.14);
}
// tiro que bate na espada durante a defesa: faísca azul e, se for da AK, volta para o jogador (um a cada instante, e devagar: dá para desviar)
function rebaterTiro(c, fonte, ponto) {
  const p = new THREE.Vector3(); if (ponto) p.copy(ponto); else p.set(c.pos.x, c.pos.y + c.meio, c.pos.z);
  soltarFaiscas(p, 5, 0x9fdcff, 5, 0.2);
  if (fonte === 'aliado') return;
  tocar.rebate();
  if (fonte !== 'jogador' || c.rebateT > 0 || jog.noTanque) return;
  c.rebateT = 0.3;
  const v = _vL.set(jog.pos.x, 1.15, jog.pos.z).sub(p).normalize().multiplyScalar(21);
  const g = criarTiroLaser(); g.position.copy(p); g.lookAt(_olharPara.copy(p).add(v));
  cena.add(g);
  tirosInimigos.push({ g, v: v.clone(), vida: 3, preso: 0, dano: fase.chefeDados.danoRebate, laser: true, livre: 0.2 });
}
function logicaEspadachim(c, dt, A, naArena, alvoX, alvoZ, dx, dz, dist) {
  const u = c.g.userData, cd = fase.chefeDados, agora = performance.now() * 0.001, e2 = c.fase2, noT = jog.noTanque;
  const foraDaArena = !naArena && Math.hypot(jog.pos.x - A.x, jog.pos.z - A.z) > A.r + 1;
  // pose: braço da espada (para a frente e para o lado), ângulo da lâmina na mão, inclinação do tronco e braço livre
  let passo = 0, mirando = false, anel = 0, bx = 0.25, bz = 0, lam = 0.35, tron = 0, ex = 0, ez = 0, kPose = 7;
  u.chiado.offset.set(Math.random(), Math.random());
  c.estrelas.visible = c.estado === 'tonto'; if (c.estrelas.visible) c.estrelas.rotation.y += dt * 5;
  if (c.rebateT > 0) c.rebateT -= dt;
  const corpoOlha = (k = 3) => { let dy = Math.atan2(-dx, -dz) - c.g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.g.rotation.y += dy * Math.min(1, dt * k); };

  if (c.estado === 'entrada') {
    // desce do céu e pousa com um baque
    if (c.pos.y > 0) {
      c.vy -= 30 * dt; c.pos.y += c.vy * dt;
      if (c.pos.y <= 0) {
        c.pos.y = 0; c.vy = 0; jog.tremor = Math.max(jog.tremor, 0.45); tocar.pisada(0);
        for (let i = 0; i < 8; i++) mundo.soltarChama(c.pos.x + Math.cos(i * 0.8) * 1.6, 0.3, c.pos.z + Math.sin(i * 0.8) * 1.6, 2, 1.1, fase.cenario.neve ? 'neve' : 'poeira');
      }
    }
    corpoOlha(4);
    if (c.t <= 0 && c.pos.y <= 0) { c.estado = 'andando'; c.t = 2.6; c.serie = 0; }
  } else if (c.estado === 'andando') {
    corpoOlha(3);
    if (dist > 7.5 && !foraDaArena) { const v = e2 ? 3.4 : 2.8, p = v * dt; c.pos.x += dx / dist * p; c.pos.z += dz / dist * p; passo = v; chefeNaArena(c, A); }
    if (c.t <= 0) {
      if (foraDaArena) c.t = 1;                                    // o jogador saiu da arena: espera
      else if (c.serie++ % 2 === 0) { c.estado = 'mirando'; c.t = e2 ? 0.8 : 1.0; c.salva = 0; tocar.laserMira(dist); }
      else { c.estado = 'preparando'; c.t = e2 ? 1.0 : 1.25; c.giros = 0; tocar.aviso(); dica('Ele levantou a espada: vai girar! Corra para longe do círculo vermelho.', 5, 'giro'); }
    }
  } else if (c.estado === 'mirando') {
    // parado: as linhas vermelhas saem dos dois ombros e mostram para onde ele vai atirar
    corpoOlha(7); mirando = c.salva === 0;
    if (c.t <= 0) {
      // um laser vai quase onde o jogador está e o outro mais à frente: quem corre de lado sem parar escapa dos dois
      if (c.salva === 0) { laserDoOmbro(c, 0, alvoX, alvoZ, 0.3); laserDoOmbro(c, 1, alvoX, alvoZ, 0.75); }
      else { laserDoOmbro(c, 0, alvoX, alvoZ, 0.55); laserDoOmbro(c, 1, alvoX, alvoZ, 0.95); }
      tocar.laserTiro(dist);
      c.salva++;
      if (e2 && c.salva < 2) c.t = 0.42;                           // segunda etapa: duas salvas seguidas
      else { c.estado = 'andando'; c.t = e2 ? 1.5 : 2.1; }
    }
  } else if (c.estado === 'preparando') {
    // espada levantada: o círculo vermelho cresce até o alcance do giro
    corpoOlha(5); bx = 2.4; lam = -0.6; tron = 0.1; ex = 0.5;
    anel = 0.55 + 0.45 * Math.max(0, 1 - Math.max(0, c.t) / 1.25);
    if (c.t <= 0) { c.estado = 'girando'; c.t = 2.6; c.hitT = 0.2; c.somT = 0; }
  } else if (c.estado === 'girando') {
    // vem girando atrás do jogador, mais devagar do que ele corre: quem corre para longe escapa
    bx = 0; bz = 1.0; lam = -1.57; ez = -0.9; kPose = 14; anel = 1;
    c.g.rotation.y -= dt * 10.5;
    if (dist > 1.6 && !foraDaArena) { const p = Math.min(dist - 1.5, cd.velocidadeGiro * (e2 ? 1.1 : 1) * dt); c.pos.x += dx / dist * p; c.pos.z += dz / dist * p; chefeNaArena(c, A); }
    c.somT -= dt; if (c.somT <= 0) { c.somT = 0.55; tocar.espada(dist); }
    c.hitT -= dt;
    if (c.hitT <= 0 && dist < cd.alcanceGiro + (noT ? 1.6 : 0)) {
      c.hitT = 0.9;
      if (noT) danoTanque(cd.danoGiro * 1.3); else danoJogador(cd.danoGiro);
      jog.tremor = Math.max(jog.tremor, 0.3); tocar.impacto();
    }
    if (Math.random() < dt * 12) { const a = Math.random() * 6.28, R = cd.alcanceGiro * 0.9; mundo.soltarChama(c.pos.x + Math.cos(a) * R, 0.4, c.pos.z + Math.sin(a) * R, 1.3, 0.7, fase.cenario.neve ? 'neve' : 'poeira'); }
    if (c.t <= 0) {
      c.giros++;
      if (e2 && c.giros < 2) { c.estado = 'preparando'; c.t = 0.75; tocar.aviso(); }
      else {
        c.estado = 'tonto'; c.t = e2 ? 3.3 : 3.9; tocar.espadaCrava(dist); jog.tremor = Math.max(jog.tremor, 0.3 / (1 + dist / 10));
        dica('A espada ficou presa no chão! Atire agora!', 4, 'tonto5');
      }
    }
  } else if (c.estado === 'tonto') {
    // espada cravada no chão, corpo curvado: é a hora de atirar
    bx = 0.9; lam = -2.2; tron = -0.3; kPose = 9;
    if (c.t <= 0) {
      c.estado = 'defesa'; c.t = e2 ? 2.7 : 3.1; tocar.defesa();
      aviso('DEFESA! Pare de atirar!', 1.7, true);
      dica('Espada AZUL: ele rebate os tiros de volta. Pare de atirar e espere a espada ficar roxa de novo.', 6, 'defesa');
    }
  } else if (c.estado === 'defesa') {
    // espada em pé na frente do corpo, azul, com o escudo: os tiros voltam
    corpoOlha(6); bx = 1.25; bz = -0.45; lam = 0.5; ex = 0.9; kPose = 10;
    if (c.t <= 0) { c.estado = 'andando'; c.t = e2 ? 1.7 : 2.3; }
  }
  c.rebate = c.estado === 'defesa';

  // corpo: pernas andando, braço da espada e a espada na pose do momento
  c.andar = (c.andar || 0) + passo * dt * 1.5;
  const sw = passo > 0 ? Math.sin(c.andar * 2.2) * 0.45 : 0, k = Math.min(1, dt * kPose);
  u.pernaE.rotation.x += (sw - u.pernaE.rotation.x) * Math.min(1, dt * 10); u.pernaD.rotation.x += (-sw - u.pernaD.rotation.x) * Math.min(1, dt * 10);
  u.bracoD.rotation.x += (bx + sw * 0.12 - u.bracoD.rotation.x) * k; u.bracoD.rotation.z += (bz - u.bracoD.rotation.z) * k;
  u.espada.rotation.x += (lam - u.espada.rotation.x) * k;
  u.bracoE.rotation.x += (ex - sw * 0.5 - u.bracoE.rotation.x) * k; u.bracoE.rotation.z += (ez - u.bracoE.rotation.z) * k;
  u.tronco.rotation.x += (tron - u.tronco.rotation.x) * Math.min(1, dt * 5);
  u.fig.position.y = passo > 0 ? Math.abs(Math.cos(c.andar * 2.2)) * 0.05 : 0;

  // linhas de mira dos ombros
  for (let i = 0; i < 2; i++) {
    const m = c.miras[i]; m.visible = mirando && c.g.visible;
    if (!m.visible) continue;
    c.g.updateMatrixWorld(true);
    m.position.copy(u.bocas[i]); c.g.localToWorld(m.position);
    tmpV.set(alvoX, (noT ? 2.2 : 1.2) - 0.5, alvoZ); m.lookAt(tmpV); m.scale.set(1, 1, m.position.distanceTo(tmpV));
    m.material.opacity = 0.45 + 0.3 * Math.abs(Math.sin(agora * 9));
  }
  // luzes: tela, olhos, ponta dos lasers, fio da espada (roxo; vermelho no ataque; azul na defesa), escudo e rastro do giro
  const def = c.estado === 'defesa', ataque = c.estado === 'preparando' || c.estado === 'girando', tonto = c.estado === 'tonto';
  if (c.flash > 0) { c.flash -= dt; u.telaMat.color.set(0xffffff); }
  else if (tonto) u.telaMat.color.setHSL((agora * 0.9) % 1, 0.7, 0.55);
  else u.telaMat.color.set(def ? 0x4ab8ff : mirando || ataque ? 0xff3a4a : e2 ? 0xd24cff : 0xb45cff);
  u.olhoMat.color.set(tonto ? 0x554466 : 0xffffff);
  u.emissorMat.color.set(mirando ? 0xff4a30 : 0x7a1a12);
  const corL = def ? 0x7fd4ff : ataque ? 0xff3a6a : tonto ? 0x5a3a7a : 0xb04cff;
  u.laminaMat.color.set(corL); u.haloMat.color.set(corL); u.haloMat.opacity = tonto ? 0.08 : def ? 0.42 + 0.15 * Math.sin(agora * 12) : 0.28;
  u.luzMat.color.set(def ? 0x4ab8ff : tonto ? 0x4a2a66 : 0xb04cff);
  u.escudo.visible = def; if (def) { u.escudo.rotation.z += dt * 0.8; u.escudoMat.opacity = 0.32 + 0.14 * Math.sin(agora * 9); }
  u.rastro.visible = c.estado === 'girando'; if (u.rastro.visible) { u.rastro.scale.set(cd.alcanceGiro, cd.alcanceGiro, 1); u.rastroMat.opacity = 0.16 + 0.1 * Math.sin(agora * 20); }
  c.anelAviso.visible = anel > 0; if (anel > 0) c.anelAviso.scale.setScalar(cd.alcanceGiro / 1.7 * anel);
}

// Chefe da fase 2, Cameraman na Privada: voa rápido em volta do jogador, para, avisa (a lente pisca) e lança os dois
// desentupidores, um depois do outro. Depois de algumas rajadas os jatos esquentam: ele desce, solta fumaça e fica fácil de acertar.
function destinoPrivada(c, A, alvoX, alvoZ) {
  const atual = Math.atan2(c.pos.z - alvoZ, c.pos.x - alvoX);
  const ang = atual + (Math.random() < 0.5 ? -1 : 1) * (1.1 + Math.random() * 1.3), R = 12 + Math.random() * 4;
  c.dest.set(alvoX + Math.cos(ang) * R, 0, alvoZ + Math.sin(ang) * R);
  const ax = c.dest.x - A.x, az = c.dest.z - A.z, ad = Math.hypot(ax, az);
  if (ad > A.r - 3.5) { c.dest.x = A.x + ax / ad * (A.r - 3.5); c.dest.z = A.z + az / ad * (A.r - 3.5); }
}
function logicaPrivada(c, dt, A, naArena, alvoX, alvoZ, dx, dz, dist) {
  const u = c.g.userData, agora = performance.now() * 0.001, rapido = c.fase2;
  let alturaVoo = 2 + Math.sin(agora * 2.2) * 0.3, lente = 0xff5a3c, bD = 0.9, bE = 0.9, andou = 0;
  c.estrelas.visible = c.estado === 'esfriando'; c.anelAviso.visible = false;
  const voar = vel => {
    const ex = c.dest.x - c.pos.x, ez = c.dest.z - c.pos.z, ed = Math.hypot(ex, ez);
    if (ed < 1) return false;
    const p = Math.min(ed, vel * dt); c.pos.x += ex / ed * p; c.pos.z += ez / ed * p; andou = p / Math.max(dt, 1e-4);
    return true;
  };
  if (c.estado === 'entrada') {
    if (c.t <= 0) { c.estado = 'voando'; c.t = 2.2; destinoPrivada(c, A, alvoX, alvoZ); }
  } else if (!naArena && Math.hypot(jog.pos.x - A.x, jog.pos.z - A.z) > A.r + 1) {
    // o jogador saiu da arena: o chefe espera no meio
    c.dest.set(A.x, 0, A.z); voar(6);
    if (c.estado !== 'esfriando') { c.estado = 'voando'; c.t = Math.max(c.t, 1.2); }
  } else if (c.estado === 'voando') {
    if (!voar(rapido ? 14 : 11)) destinoPrivada(c, A, alvoX, alvoZ);
    if (c.rearmar > 0) { c.rearmar -= dt; if (c.rearmar <= 0) u.desD.visible = u.desE.visible = true; }     // puxa mais dois da caixa da privada
    if (c.t <= 0 && c.rearmar <= 0 && dist > 6 && dist < 26) { c.estado = 'aviso'; c.t = rapido ? 0.7 : 0.95; tocar.aviso(); }
  } else if (c.estado === 'aviso') {
    lente = Math.sin(c.t * 32) > 0 ? 0xff1c1c : 0xffe23c;
    bD = -2.2; if (rapido) bE = -2.2;                             // braço armado para trás
    if (c.t <= 0) { c.estado = 'lancando'; c.mao = 0; c.lancT = 0; }
  } else if (c.estado === 'lancando') {
    lente = 0xff1c1c;
    c.lancT -= dt;
    if (c.lancT <= 0 && c.mao < 2) { lancarDesentupidor(c, c.mao, dist); c.mao++; c.lancT = rapido ? 0.32 : 0.48; }
    bD = c.mao > 0 ? 2.1 : -2.2; bE = c.mao > 1 ? 2.1 : -2.2;
    if (c.mao >= 2 && c.lancT <= 0) {
      c.rajadas++;
      if (c.rajadas >= (rapido ? 3 : 2)) {
        c.rajadas = 0; c.estado = 'esfriando'; c.t = rapido ? 2.4 : 2.9;
        dica('Os jatos esquentaram e ele desceu. Atire agora!', 3.5, 'esfriando');
      } else { c.estado = 'voando'; c.t = rapido ? 0.9 : 1.4; destinoPrivada(c, A, alvoX, alvoZ); }
    }
  } else if (c.estado === 'esfriando') {
    alturaVoo = 0.15; lente = Math.sin(agora * 9) > 0 ? 0x6a2a20 : 0x3a1a16;
    bD = bE = 0.3;
    c.estrelas.rotation.y += dt * 5;
    u.cabeca.rotation.z = Math.sin(agora * 10) * 0.2;
    if (Math.random() < dt * 9) mundo.soltarChama(c.pos.x + (Math.random() - 0.5) * 2.4, c.pos.y + 0.5, c.pos.z + (Math.random() - 0.5) * 2.4, 2, 1.3, 'fumaca');
    if (c.t <= 0) {
      u.cabeca.rotation.z = 0; u.desD.visible = u.desE.visible = true; c.rearmar = 0;
      c.estado = 'voando'; c.t = rapido ? 1.1 : 1.7; destinoPrivada(c, A, alvoX, alvoZ); tocar.descarga();
    }
  }
  c.pos.y += (alturaVoo - c.pos.y) * Math.min(1, dt * (c.estado === 'esfriando' ? 2.6 : 2.2));
  u.braçoD.rotation.x += (bD - u.braçoD.rotation.x) * Math.min(1, dt * 16);
  u.braçoE.rotation.x += (bE - u.braçoE.rotation.x) * Math.min(1, dt * 16);
  abrirBracoPrivada(u.braçoD, 1); abrirBracoPrivada(u.braçoE, -1);
  u.lenteMat.color.set(lente);
  if (c.flash > 0) { c.flash -= dt; u.lenteMat.color.set(0xffffff); }
  const ligado = c.estado !== 'esfriando';
  if (u.canelas) u.canelas.forEach((c, i) => { c.rotation.x = -0.05 + Math.sin(agora * 2.1 + i * 1.9) * 0.1 - (andou > 2 ? 0.12 : 0); });      // canelas balançando para fora do vaso
  for (const j of u.jatos) { j.visible = ligado; j.scale.y = 0.8 + Math.random() * 0.5; }
  // inclina para o lado em que está voando, como uma moto
  u.corpo.rotation.z += ((andou > 2 ? 0.16 : 0) * Math.sign(Math.sin(agora * 0.7)) + Math.sin(agora * 1.7) * 0.04 - u.corpo.rotation.z) * Math.min(1, dt * 4);
  u.corpo.rotation.x += ((andou > 2 ? 0.1 : 0) - u.corpo.rotation.x) * Math.min(1, dt * 4);
  c.g.rotation.y = Math.atan2(-dx, -dz);
  chefeNaArena(c, A);
}
function danoChefe(v, fonte, ponto) {
  const c = chefe;
  if (!c.ativo || c.estado === 'entrada' || c.estado === 'derrotado') return;
  if (c.rebate) { rebaterTiro(c, fonte, ponto); return; }                    // espadachim se defendendo: nada passa
  const exposto = c.estado === 'tonto' || c.estado === 'esfriando' || c.estado === 'cansada';
  if (exposto) v *= 1.5;
  else {
    // blindado: fora da hora certa o tiro vale pouco. Depois de alguns tiros assim, o jogo avisa (uma vez só).
    // (a cabeça do TV Man, enquanto se solta ou volta, já tem a redução dela: as duas não se somam)
    if (!(fase.chefeTipo === 'cabeca' && (c.estado === 'soltando' || c.estado === 'voltando'))) v *= fase.chefeDados.blindagem ?? BASE.blindagemChefe;
    if (fonte !== 'aliado' && ++c.tirosBlindado === 25) dica('O chefe é blindado! Guarde as balas para a hora em que ele para: aí o tiro vale muito mais.', 6, 'blindado');
  }
  if (fase.chefeTipo === 'cabeca') {
    if (c.estado === 'soltando' || c.estado === 'voltando') v *= 0.5;
    // voando, a cabeça desvia de um tiro de vez em quando (o tiro seguinte já acerta)
    if (c.estado === 'voando' && fonte !== 'aliado' && c.esquiva <= 0 && c.desvioT <= 0) { desviarCabeca(c); return; }
  }
  if (fase.chefeTipo === 'caixaSom' && (c.estado === 'recuando' || c.estado === 'quebrando')) v *= 0.3;      // enquanto o braço quebra, ele fica blindado
  if (fonte === 'aliado') {
    const piso = c.max * BASE.aliadoChefeMinimo;
    v = Math.min(v, Math.max(0, c.energia - piso));
    if (v <= 0) return;
  }
  c.energia -= v; c.flash = exposto ? 0.06 : 0.02;
  if (!c.fase2 && c.energia < c.max * 0.5) {
    c.fase2 = true;
    if (fase.chefeTipo === 'caixaSom') { c.estado = 'recuando'; c.t = 6; c.serie = 0; aviso('O braço dele está quebrando!', 2.2, true); }     // segunda etapa: o braço cai e vira um fio elétrico
    else if (fase.chefeTipo === 'cabeca') aviso('A cabeça ficou mais rápida!', 1.8, true);          // segunda etapa: voa mais depressa e dá duas salvas
    else if (fase.chefeTipo === 'espadachim') aviso('Ele ficou mais rápido e gira duas vezes!', 2.4, true);
    else if (fase.chefeTipo === 'lanternas') aviso('Ele ficou mais rápido e dá dois socos!', 2.4, true);
    else {
      aviso('Ele ficou mais rápido!', 1.8, true);
      fila.push({ x: D.arena.x - 10, z: D.arena.z - 12 }, { x: D.arena.x + 10, z: D.arena.z - 12 });
    }
  }
  if (c.energia <= 0) {
    c.energia = 0; c.estado = 'derrotado'; c.t = 2.2;
    for (const d of drones) if (d.ativo) destruirDrone(d, false);
    fila = [];
    for (const p of tirosInimigos) cena.remove(p.g); tirosInimigos = [];
    limparOndasSom();
    if (c.g.userData.jatos) for (const j of c.g.userData.jatos) j.visible = false;
    for (const m of c.miras) m.visible = false;
    c.rebate = false; c.anelAviso.visible = false; c.estrelas.visible = false;
    if (c.marca) c.marca.visible = false;
    if (c.g.userData.escudo) { c.g.userData.escudo.visible = false; c.g.userData.rastro.visible = false; }
    tocar.explosao(8);
  }
}


// ---------------------------------------------------------------- soldados-robô (fase 3 em diante)
// "soldado" anda pelo caminho, para a uma distância, mira (a linha vermelha avisa) e dispara lasers lentos.
// "atirador" fica atrás de uma árvore grossa, sempre do lado oposto ao do jogador: só leva tiro quando sai para
// atirar ou quando o jogador dá a volta na árvore mais rápido do que ele consegue acompanhar.
const _pt = { x: 0, z: 0 }, _vL = new THREE.Vector3();
const volta = a => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
function criarSoldadoInimigo(x, z, classe, arv) {
  const padrao = classe === 'atirador' ? { energia: 42, dano: 9, velocidadeTiro: 17, giro: 1.05, pausa: 3.2 } : { energia: 48, velocidade: 3.1, dano: 7, velocidadeTiro: 15, tiros: 2 };
  const cfg = fase[classe] || padrao;
  const g = criarSoldado(classe);
  _pt.x = x; _pt.z = z; if (!arv) mundo.limitar(_pt, 0.5);
  const d = {
    tipo: 'drone', classe, chao: true, raio: 0.5, g, pos: new THREE.Vector3(_pt.x, 1.15, _pt.z), energia: cfg.energia, cfg,
    estado: arv ? 'escondido' : 'vindo', t: 0, vel: new THREE.Vector3(), flash: 0, ativo: true, bob: 0,
    espera: arv ? 1.6 + Math.random() * 1.6 : 1.2 + Math.random(), yaw: 0, passo: Math.random() * 6, alcance: 9.5 + Math.random() * 4,
    lado: Math.random() < 0.5 ? -1 : 1, tiros: 0, arv: arv || null, angArv: 0, fora: 0,
    esf: arv ? [{ dy: 0, r: 0.42 }, { dy: 0.6, r: 0.27 }, { dy: -0.62, r: 0.34 }] : [{ dy: 0, r: 0.5 }, { dy: 0.6, r: 0.3 }, { dy: -0.62, r: 0.38 }],
  };
  if (arv) { d.angArv = Math.atan2(arv.z - jog.pos.z, arv.x - jog.pos.x); d.pos.x = arv.x + Math.cos(d.angArv) * (arv.r + 0.62); d.pos.z = arv.z + Math.sin(d.angArv) * (arv.r + 0.62); }
  g.position.set(d.pos.x, 0, d.pos.z);
  cena.add(g); sombra(g); criarBlob(g, 0.5);
  drones.push(d);
  if (!arv) tocar.robo(camera.position.distanceTo(g.position));
  return d;
}
// ---------------------------------------------------------------- bichos-robô: lobo e urso
// Lobo: corre em ziguezague até perto, abaixa e pisca os olhos (aviso), dá o bote em linha reta e foge para voltar.
// Urso: anda devagar e aguenta muito tiro; de longe levanta e ruge (aviso) e investe em linha reta; depois para cansado.
function criarBicho(x, z, classe) {
  const ini = fase.inimigos, lobo = classe === 'lobo';
  const cfg = fase[classe] || (lobo
    ? { energia: Math.round(ini.energia * 3.2), velocidade: ini.velocidade * 1.55, dano: Math.round(ini.dano * 1.1) }      // aguenta vários tiros e corre quase o dobro do jogador
    : { energia: Math.round(ini.energia * 15), velocidade: 4.4, dano: Math.round(ini.dano * 1.8) });
  const neve = !!fase.cenario.neve, g = lobo ? criarLoboRobo(neve) : criarUrsoRobo(neve);
  _pt.x = x; _pt.z = z; mundo.limitar(_pt, lobo ? 0.6 : 1.1);
  const d = {
    tipo: 'drone', classe, chao: true, bicho: true, raio: lobo ? 0.62 : 1.0, g, pos: new THREE.Vector3(_pt.x, lobo ? 0.92 : 1.08, _pt.z), energia: cfg.energia, cfg,
    estado: 'vindo', t: 0, tTotal: 1, vel: new THREE.Vector3(), flash: 0, ativo: true, bob: 0, espera: 0.3 + Math.random() * 0.7, yaw: 0, passo: Math.random() * 6,
    lado: Math.random() < 0.5 ? -1 : 1, zig: Math.random() * 6, esq: 0, esqEspera: 0, eAnt: cfg.energia, golpeFeito: false, dirx: 0, dirz: -1, alto: 0, erguido: 0, base: lobo ? 0.92 : 1.08,
    esf: lobo ? [{ dy: 0, r: 0.55 }, { dy: 0.36, r: 0.34 }] : [{ dy: 0, r: 0.82 }, { dy: 0.42, r: 0.5 }, { dy: -0.55, r: 0.45 }],
  };
  g.position.set(d.pos.x, 0, d.pos.z);
  d.yaw = Math.atan2(-(jog.pos.x - d.pos.x), -(jog.pos.z - d.pos.z)); g.rotation.y = d.yaw;
  cena.add(g); sombra(g); g.traverse(n => { if (n.userData.semSombra) n.castShadow = false; }); criarBlob(g, lobo ? 0.7 : 1.3);
  drones.push(d);
  return d;
}
// ---------------------------------------------------------------- fase 6: Pé-Grande, bolas de neve, pontas de gelo e o Gigante das Lanternas
let bolasNeve = [], estalactites = [];
let _gBolaNeve = null, _mBolaNeve = null;
function malhaBolaNeve() {
  if (!_gBolaNeve) { _gBolaNeve = new THREE.SphereGeometry(0.55, 10, 8); _mBolaNeve = new THREE.MeshLambertMaterial({ color: 0xf4f8ff, emissive: 0x39485c }); }
  return new THREE.Mesh(_gBolaNeve, _mBolaNeve);
}
function limparNeve() { for (const b of bolasNeve) { cena.remove(b.m); cena.remove(b.marca); } bolasNeve = []; }
function limparTelaFase6() {
  const a = $('clarao'), b = $('geada'); if (a) a.style.opacity = 0; if (b) b.style.opacity = 0;
  if (chefe && chefe.clarao) chefe.clarao = 0;
}
// claridade das lanternas do chefe e neve na beira da tela (quando a bola de neve acerta): as duas sobem e descem devagar
function atualizarTelaFase6(dt) {
  if (jog.frio > 0) jog.frio = Math.max(0, jog.frio - dt);
  const g = $('geada'); if (g) g.style.opacity = (Math.min(1, jog.frio / 0.7) * 0.85).toFixed(3);
  if (chefe && chefe.marca) { const el = $('clarao'); if (el) el.style.opacity = (Math.max(0, chefe.clarao) * (fase.chefeDados.clarao ?? 0.6)).toFixed(3); }
}

// Pé-Grande: gigante de pelo branco. Anda devagar, para a uns 13 m e joga bolas de neve (o círculo azul no chão mostra onde
// a bola vai cair). De perto levanta os dois braços e dá um pisão; depois fica cansado. Se o jogador perde a vida, ele volta
// inteiro para o lugar dele.
function criarPeGrande(x, z) {
  const ini = fase.inimigos;
  const cfg = fase.yeti || { energia: ini.energia * 30, velocidade: 2.7, dano: Math.round(ini.dano * 1.35), raioBola: 2.3, intervalo: 3.3 };
  const g = criarYeti();
  _pt.x = x; _pt.z = z; mundo.limitar(_pt, 1.5);
  const anel = criarMarcaSoco(5.6, 0x2a9cff, 0x8fd6ff); g.add(anel);            // aviso do pisão, em volta dele
  const bola = malhaBolaNeve(); bola.visible = false; g.userData.mao.add(bola);      // a bola que ele junta na mão
  const d = {
    tipo: 'drone', classe: 'yeti', chao: true, bicho: true, yeti: true, raio: 1.3, g, pos: new THREE.Vector3(_pt.x, 2.6, _pt.z), energia: cfg.energia, max: cfg.energia, cfg,
    origX: x, origZ: z, estado: 'vindo', t: 0, tTotal: 1, vel: new THREE.Vector3(), flash: 0, ativo: true, bob: 0, espera: 1.4, yaw: 0, passo: 0, lanc: 0, anel, bola,
    curva: 0, bD: 0.12, bE: 0.12, cD: 0.3, cE: 0.3, quarto: 4,
    esf: [{ dy: -1.5, r: 0.85 }, { dy: 0.3, r: 1.3 }, { dy: 1.75, r: 0.7 }],
  };
  g.position.set(d.pos.x, 0, d.pos.z);
  d.yaw = Math.atan2(-(jog.pos.x - d.pos.x), -(jog.pos.z - d.pos.z)); g.rotation.y = d.yaw;
  cena.add(g); sombra(g); g.traverse(n => { if (n.userData.semSombra) n.castShadow = false; }); criarBlob(g, 1.9);
  drones.push(d);
  return d;
}
function lancarBolaNeve(d, alvo) {
  const cfg = d.cfg, u = d.g.userData, noT = jog.noTanque;
  d.g.updateMatrixWorld(true);
  const p0 = u.mao.getWorldPosition(new THREE.Vector3());
  const dist = Math.hypot(alvo.x - p0.x, alvo.z - p0.z);
  const T = THREE.MathUtils.clamp(dist / 15, 1.05, 2.0);
  // uma bola vai quase onde o jogador está, a seguinte vai mais à frente do caminho dele: quem olha o círculo e sai, escapa das duas
  const guia = d.lanc++ % 2 ? 0.7 : 0.25, vx = noT ? 0 : jog.vx, vz = noT ? 0 : jog.vz;
  _pt.x = alvo.x + vx * T * guia; _pt.z = alvo.z + vz * T * guia; mundo.limitar(_pt, 0.5);
  const m = malhaBolaNeve(); m.position.copy(p0); m.castShadow = true; cena.add(m);
  const marca = criarMarcaSoco(cfg.raioBola, 0x2a9cff, 0x8fd6ff); marca.position.set(_pt.x, 0.14, _pt.z); marca.visible = true; cena.add(marca);
  bolasNeve.push({ m, marca, x0: p0.x, y0: p0.y, z0: p0.z, tx: _pt.x, tz: _pt.z, t: 0, T, h: 2.5 + dist * 0.16, raio: cfg.raioBola, dano: cfg.dano });
  tocar.lancar(dist);
}
function atualizarBolasNeve(dt) {
  if (!bolasNeve.length) return;
  for (const b of bolasNeve) {
    b.t += dt;
    const k = Math.min(1, b.t / b.T);
    b.m.position.set(b.x0 + (b.tx - b.x0) * k, b.y0 * (1 - k) + 0.5 * k + b.h * 4 * k * (1 - k), b.z0 + (b.tz - b.z0) * k);
    b.m.rotation.x += dt * 5;
    b.marca.userData.disco.material.opacity = 0.16 + 0.3 * k;
    if (k < 1) continue;
    b.fim = true; cena.remove(b.m); cena.remove(b.marca);
    const noT = jog.noTanque, ax = noT ? tanque.pos.x : jog.pos.x, az = noT ? tanque.pos.z : jog.pos.z;
    const dj = Math.hypot(ax - b.tx, az - b.tz), longe = Math.hypot(jog.pos.x - b.tx, jog.pos.z - b.tz);
    for (let i = 0; i < 9; i++) mundo.soltarChama(b.tx + Math.cos(i * 0.7) * b.raio * 0.6, 0.4, b.tz + Math.sin(i * 0.7) * b.raio * 0.6, 1.6, 0.9, 'neve');
    soltarFaiscas(tmpV.set(b.tx, 0.6, b.tz), 10, 0xeaf4ff, 5, 0.3);
    tocar.ploc(longe); tocar.impacto();
    if (estado === 'jogando' && dj < b.raio + (noT ? 1.4 : 0)) {
      if (noT) danoTanque(b.dano * 1.2);
      else if (!(jog.protecao > 0)) { danoJogador(b.dano); jog.frio = 2.2; dica('A bola de neve deixa você mais lento por um instante. Olhe o círculo azul e saia de dentro!', 6, 'frio'); }
      jog.tremor = Math.max(jog.tremor, 0.3);
    }
  }
  bolasNeve = bolasNeve.filter(b => !b.fim);
}
function atualizarPeGrande(d, dt, alvo, dx, dz, dist) {
  const u = d.g.userData, cfg = d.cfg, agora = performance.now() * 0.001, noT = jog.noTanque;
  let andou = 0, bD = 0.12, bE = 0.12, cD = 0.3, cE = 0.3, curva = 0, piscar = false, anel = false, kPose = 6;
  const mover = (mx, mz, v) => {
    _pt.x = d.pos.x + mx * v * dt; _pt.z = d.pos.z + mz * v * dt; mundo.limitar(_pt, 1.5);
    andou = Math.hypot(_pt.x - d.pos.x, _pt.z - d.pos.z) / Math.max(dt, 1e-4); d.pos.x = _pt.x; d.pos.z = _pt.z;
  };
  const naCaverna = mundo.noTunel(alvo.x, alvo.z);                  // dentro da caverna a bola não chega: ele vai até a boca e espera
  if (d.estado === 'recuando') d.estado = 'vindo';
  if (d.estado === 'vindo') {
    d.espera -= dt;
    if ((dist > 13 || naCaverna) && dist > 4 && dist < 60 && !mundo.noTunel(d.pos.x + dx / dist * 3, d.pos.z + dz / dist * 3)) mover(dx / dist, dz / dist, cfg.velocidade);
    if (d.espera <= 0) {
      if (dist < 5.4) { d.estado = 'erguendo'; d.t = d.tTotal = 1.1; tocar.rugido(dist); }
      else if (dist < 48 && !naCaverna) { d.estado = 'pegando'; d.t = d.tTotal = 0.8; }
      else d.espera = 0.5;
    }
  } else if (d.estado === 'pegando') {
    // abaixa e junta neve na mão direita: a bola cresce
    const k = 1 - d.t / d.tTotal; curva = 0.78; bD = 0.3; cD = 0.1; bE = 0.2; kPose = 7;
    d.bola.visible = k > 0.35; d.bola.scale.setScalar(0.25 + 0.75 * Math.max(0, (k - 0.35) / 0.65));
    if (d.t <= 0) { d.estado = 'armando'; d.t = d.tTotal = 0.7; tocar.rosnado(dist); }
  } else if (d.estado === 'armando') {
    // levanta o braço com a bola e os olhos piscam: é o aviso
    curva = -0.14; bD = 2.85; cD = 0.5; bE = 0.6; piscar = true; kPose = 9;
    if (d.t <= 0) { d.bola.visible = false; lancarBolaNeve(d, alvo); d.estado = 'soltando'; d.t = 0.5; }
  } else if (d.estado === 'soltando') {
    curva = 0.3; bD = 1.0; cD = 0.1; kPose = 16;
    if (d.t <= 0) { d.estado = 'vindo'; d.espera = Math.max(0.6, cfg.intervalo * (0.85 + Math.random() * 0.3) - 2.0); }
  } else if (d.estado === 'erguendo') {
    // de perto: levanta os dois braços e dá um pisão. O círculo azul em volta dele mostra até onde pega.
    curva = -0.16; bD = bE = 2.8; cD = cE = 0.35; piscar = true; anel = true; kPose = 8;
    if (d.t <= 0) {
      const alcance = 5.6 + (noT ? 1.6 : 0);
      if (dist < alcance) { if (noT) danoTanque(cfg.dano * 1.9); else danoJogador(cfg.dano * 1.6); }
      jog.tremor = Math.max(jog.tremor, 0.5 / (1 + dist / 9)); tocar.pisada(dist); tocar.impacto();
      for (let i = 0; i < 12; i++) mundo.soltarChama(d.pos.x + Math.cos(i * 0.52) * 3.6, 0.3, d.pos.z + Math.sin(i * 0.52) * 3.6, 2, 1.0, 'neve');
      d.estado = 'cansado'; d.t = 2.3;
    }
  } else if (d.estado === 'cansado') {
    curva = 0.5; bD = bE = 0.9; cD = cE = 0.15; kPose = 14;
    if (d.t <= 0) { d.estado = 'vindo'; d.espera = 0.9; }
  }
  if (d.estado !== 'pegando' && d.estado !== 'armando') d.bola.visible = false;
  // ninguém atravessa o Pé-Grande: quem encosta é empurrado para fora
  if (!noT && dist < 2.3 && estado === 'jogando') { _pt.x = d.pos.x + dx / dist * 2.3; _pt.z = d.pos.z + dz / dist * 2.3; mundo.limitar(_pt, 0.5); jog.pos.x = _pt.x; jog.pos.z = _pt.z; }
  // gasta muita bala: a cada quarto da energia que ele perde, caem dois caixotinhos de munição do lado do jogador
  const quarto = Math.ceil(4 * Math.max(0, d.energia) / d.max);
  if (quarto < d.quarto) { d.quarto = quarto; const k = Math.min(0.6, 4 / dist); criarDrop(d.pos.x + dx * k - dz / dist * 0.8, d.pos.z + dz * k + dx / dist * 0.8); criarDrop(d.pos.x + dx * k + dz / dist * 0.8, d.pos.z + dz * k - dx / dist * 0.8); aviso('Caiu munição!', 1.2, true); }
  // olhos azuis: piscam branco no aviso; apagam um pouco quando está cansado
  if (d.flash > 0) { d.flash -= dt; u.luzMat.color.set(0xffffff); }
  else if (piscar) u.luzMat.color.set(Math.sin(agora * 30) > 0 ? 0xffffff : u.corLuz);
  else if (d.estado === 'cansado') u.luzMat.color.set(0x2a5a78);
  else u.luzMat.color.set(u.corLuz);
  // corpo: passos pesados, tronco que dobra, braços e cotovelos na pose do momento
  const k = Math.min(1, dt * kPose);
  d.passo += andou * dt * 0.95;
  const sw = andou > 0.3 ? Math.sin(d.passo) * 0.42 : 0;
  d.curva += (curva - d.curva) * k; d.bD += (bD - d.bD) * k; d.bE += (bE - d.bE) * k; d.cD += (cD - d.cD) * k; d.cE += (cE - d.cE) * k;
  u.tronco.rotation.x = -d.curva; u.tronco.rotation.z = sw * 0.06;
  u.bracos[1].q.rotation.x = d.bD + d.curva * (d.estado === 'pegando' ? 1 : 0.5) - sw * 0.5; u.bracos[1].j.rotation.x = d.cD;
  u.bracos[0].q.rotation.x = d.bE + d.curva * 0.5 + sw * 0.5; u.bracos[0].j.rotation.x = d.cE;
  u.bracos[0].q.rotation.z = -0.1; u.bracos[1].q.rotation.z = 0.1;
  u.pernas[0].q.rotation.x = sw; u.pernas[0].j.rotation.x = -Math.max(0, -sw) * 0.9;
  u.pernas[1].q.rotation.x = -sw; u.pernas[1].j.rotation.x = -Math.max(0, sw) * 0.9;
  u.fig.position.y = andou > 0.3 ? Math.abs(Math.cos(d.passo)) * 0.07 : 0;
  d.anel.visible = anel; if (anel) d.anel.userData.disco.material.opacity = 0.14 + 0.3 * (1 - d.t / d.tTotal);
  d.g.position.set(d.pos.x, 0, d.pos.z);
  d.yaw += volta(Math.atan2(-dx, -dz) - d.yaw) * Math.min(1, dt * (d.estado === 'cansado' ? 0.6 : 3));
  d.g.rotation.y = d.yaw;
  // barra de energia em cima da cabeça, virada para a câmera
  u.barra.rotation.y = Math.atan2(camera.position.x - d.pos.x, camera.position.z - d.pos.z) - d.yaw;
  const e = Math.max(0, d.energia / d.max); u.cheio.scale.x = Math.max(0.001, e); u.cheio.position.x = -(1 - e) * 1.1;
}

// Pontas de gelo do teto da caverna: quando alguém chega perto, a ponta treme (aparece o círculo azul no chão) e cai.
function distTrecho(px, pz, T) {
  const sx = T.bx - T.ax, sz = T.bz - T.az, L2 = sx * sx + sz * sz || 1;
  const t = Math.max(0, Math.min(1, ((px - T.ax) * sx + (pz - T.az) * sz) / L2));
  return Math.hypot(px - T.ax - sx * t, pz - T.az - sz * t);
}
function criarEstalactites() {
  estalactites = [];
  const lista = D.estalactites || [];
  if (!lista.length) return;
  const geo = new THREE.ConeGeometry(0.46, 2.4, 7), mGelo = new THREE.MeshLambertMaterial({ color: 0xd8f0ff, emissive: 0x1d4c6c });
  for (const e of lista) {
    let teto = 0;
    for (const T of mundo.tuneis) { const dd = distTrecho(e.x, e.z, T), R = T.r + 0.45; if (dd < R) teto = Math.max(teto, Math.sqrt(R * R - dd * dd)); }
    if (!teto) teto = 5;
    const m = new THREE.Mesh(geo, mGelo); m.rotation.x = Math.PI; m.position.set(e.x, teto - 1.1, e.z); mundo.objetos.add(m);
    const marca = criarMarcaSoco(1.7, 0x2a9cff, 0x8fd6ff); marca.position.set(e.x, 0.14, e.z); mundo.objetos.add(marca);
    estalactites.push({ x: e.x, z: e.z, m, marca, y0: teto - 1.1, estado: 'presa', t: 0, vy: 0 });
  }
}
function atualizarEstalactites(dt) {
  if (!estalactites.length || estado !== 'jogando') return;
  const noT = jog.noTanque, ax = noT ? tanque.pos.x : jog.pos.x, az = noT ? tanque.pos.z : jog.pos.z;
  for (const e of estalactites) {
    if (e.estado === 'caiu') continue;
    const dj = Math.hypot(ax - e.x, az - e.z);
    if (e.estado === 'presa') {
      if (dj < 8.6) {                                 // treme quando alguém vem chegando: quem segue reto sem desviar chega embaixo bem na hora da queda
        e.estado = 'tremendo'; e.t = 0.95; e.marca.visible = true; tocar.madeira(dj); tocar.metal(dj);
        dica('Cuidado com as pontas de gelo do teto! Quando aparecer o círculo azul, não passe por baixo.', 6, 'estalactite');
      }
    } else if (e.estado === 'tremendo') {
      e.t -= dt; e.m.position.x = e.x + Math.sin(e.t * 46) * 0.05; e.m.rotation.z = Math.sin(e.t * 38) * 0.04;
      e.marca.userData.disco.material.opacity = 0.16 + 0.3 * (1 - Math.max(0, e.t) / 0.95);
      if (e.t <= 0) { e.estado = 'caindo'; e.vy = 0; e.m.position.x = e.x; e.m.rotation.z = 0; }
    } else if (e.estado === 'caindo') {
      e.vy -= 32 * dt; e.m.position.y += e.vy * dt;
      if (e.m.position.y <= 1.2) {
        e.estado = 'caiu'; e.m.visible = false; e.marca.visible = false;
        soltarFaiscas(tmpV.set(e.x, 0.7, e.z), 12, 0xcfeeff, 6, 0.28);
        for (let i = 0; i < 5; i++) mundo.soltarChama(e.x + Math.cos(i * 1.3) * 0.8, 0.3, e.z + Math.sin(i * 1.3) * 0.8, 1.2, 0.7, 'neve');
        tocar.ploc(dj); tocar.impacto();
        const dano = (fase.estalactite && fase.estalactite.dano) || 12;
        // no tanque a ponta de gelo só arranha
        if (dj < 1.7 + (noT ? 0.8 : 0)) { if (noT) danoTanque(dano * 0.4); else danoJogador(dano); jog.tremor = Math.max(jog.tremor, 0.25); }
      }
    }
  }
}

// Chefe da fase 6, Gigante das Lanternas. Anda devagar atrás do jogador; as lanternas acendem aos poucos (aviso) e soltam
// uma claridade suave que atrapalha a visão por um instante: sobe e desce devagar, nunca pisca e nunca deixa a tela toda
// branca. Quem olha para o lado ou fica atrás de uma pedra quase não é atrapalhado. Só depois que a claridade passa ele
// levanta o punho: o círculo vermelho mostra onde o soco vai cair e fica parado tempo bastante para sair de dentro.
// Depois do soco o punho fica preso no chão: é a hora de atirar. Na segunda etapa ele é mais rápido e dá dois socos.
function logicaLanternas(c, dt, A, naArena, alvoX, alvoZ, dx, dz, dist) {
  const u = c.g.userData, cd = fase.chefeDados, e2 = c.fase2, noT = jog.noTanque, agora = performance.now() * 0.001, R = cd.alcanceSoco;
  const foraDaArena = !naArena && Math.hypot(jog.pos.x - A.x, jog.pos.z - A.z) > A.r + 1;
  // pose: braço do soco, o outro braço, inclinação do tronco (negativo = para a frente), quanto ajoelha e força das lanternas
  let passo = 0, luz = 0.14, soco = 0.1, livre = 0.1, tron = 0, aj = 0, kPose = 6, claraoAlvo = 0;
  u.chiado.offset.set(Math.random(), Math.random());
  c.estrelas.visible = c.estado === 'tonto'; if (c.estrelas.visible) c.estrelas.rotation.y += dt * 5;
  const olhar = (px, pz, k) => { let dy = Math.atan2(-(px - c.pos.x), -(pz - c.pos.z)) - c.g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.g.rotation.y += dy * Math.min(1, dt * k); };
  const neve = fase.cenario.neve ? 'neve' : 'poeira';

  if (c.estado === 'entrada') {
    if (c.pos.y > 0) {
      c.vy -= 30 * dt; c.pos.y += c.vy * dt;
      if (c.pos.y <= 0) {
        c.pos.y = 0; c.vy = 0; jog.tremor = Math.max(jog.tremor, 0.6); tocar.pisada(0); tocar.bracoCai();
        for (let i = 0; i < 12; i++) mundo.soltarChama(c.pos.x + Math.cos(i * 0.52) * 2.6, 0.3, c.pos.z + Math.sin(i * 0.52) * 2.6, 2.2, 1.2, neve);
      }
    }
    olhar(alvoX, alvoZ, 4);
    if (c.t <= 0 && c.pos.y <= 0) { c.estado = 'andando'; c.t = 2.6; }
  } else if (c.estado === 'andando') {
    olhar(alvoX, alvoZ, 2.6);
    if (dist > 9 && !foraDaArena) { const v = e2 ? 3.1 : 2.6, p = v * dt; c.pos.x += dx / dist * p; c.pos.z += dz / dist * p; passo = v; chefeNaArena(c, A); }
    if (c.t <= 0) {
      if (foraDaArena) c.t = 1;
      else { c.estado = 'acendendo'; c.t = c.tTotal = e2 ? 1.0 : 1.3; c.socos = 0; tocar.aviso(); dica('As lanternas estão acendendo! Olhe para o lado ou fique atrás de uma pedra.', 5, 'luz'); }
    }
  } else if (c.estado === 'acendendo') {
    // as lanternas acendem devagar: é o aviso, ainda não atrapalha a visão
    olhar(alvoX, alvoZ, 4); luz = 0.14 + 0.6 * (1 - c.t / c.tTotal); livre = 0.45; soco = 0.45;
    if (c.t <= 0) { c.estado = 'clarao'; c.t = c.tTotal = 1.9; }
  } else if (c.estado === 'clarao') {
    // claridade na tela: sobe em meio segundo, segura um pouco e desce em meio segundo
    olhar(alvoX, alvoZ, 1.5); livre = 0.45; soco = 0.45;
    const k = 1 - c.t / c.tTotal, env = k < 0.26 ? k / 0.26 : k > 0.74 ? Math.max(0, (1 - k) / 0.26) : 1;
    luz = 0.74 + 0.26 * env;
    // quem olha para o chefe recebe a luz em cheio; de lado ou de costas, bem menos; atrás de uma pedra, quase nada
    const fx = -Math.sin(jog.yaw), fz = -Math.cos(jog.yaw), frente = (fx * -dx + fz * -dz) / dist;
    let fator = 0.25 + 0.75 * THREE.MathUtils.smoothstep(frente, -0.1, 0.6);
    if (abrigado(c.pos.x, c.pos.z, alvoX, alvoZ)) fator *= 0.2;
    if (dist > 30) fator *= 0.7;
    claraoAlvo = env * fator;
    if (c.t <= 0) {
      c.estado = 'armando'; c.t = c.tTotal = e2 ? 1.55 : 1.85; c.travou = false; tocar.aviso();
      dica('Círculo vermelho: o soco vai cair aí. Saia de dentro!', 5, 'soco');
    }
  } else if (c.estado === 'armando') {
    // punho levantado: o círculo segue o jogador só no começo e depois fica parado até o soco cair
    soco = 2.75; livre = -0.35; tron = 0.12; luz = 0.4; kPose = 8;
    const k = 1 - c.t / c.tTotal;
    if (!c.travou) { c.socoX = alvoX; c.socoZ = alvoZ; if (k > 0.34) c.travou = true; }
    c.marca.visible = true; c.marca.position.set(c.socoX, 0.14, c.socoZ); c.marca.userData.disco.material.opacity = 0.16 + 0.3 * k;
    olhar(c.socoX, c.socoZ, 6);
    // chega até o punho alcançar a marca (uns 3 m à frente dele)
    const mx = c.socoX - c.pos.x, mz = c.socoZ - c.pos.z, md = Math.hypot(mx, mz) || 0.001;
    if (md > 3.2) { const p = Math.min(md - 3.0, (e2 ? 7.5 : 6.5) * dt); c.pos.x += mx / md * p; c.pos.z += mz / md * p; passo = 3; chefeNaArena(c, A); }
    else if (md < 2.6) { const p = Math.min(2.8 - md, 4 * dt); c.pos.x -= mx / md * p; c.pos.z -= mz / md * p; }
    if (c.t <= 0) { c.estado = 'soco'; c.t = c.tTotal = 0.34; tocar.investida(); }
  } else if (c.estado === 'soco') {
    // ajoelha e desce o punho na marca
    const k = 1 - c.t / c.tTotal; soco = 2.75 - 1.65 * k; livre = -0.35; tron = 0.12 - 0.82 * k; aj = k; kPose = 40; luz = 0.4;
    c.marca.visible = true;
    if (c.t <= 0) {
      const dm = Math.hypot(alvoX - c.socoX, alvoZ - c.socoZ);
      if (estado === 'jogando' && dm < R + (noT ? 1.6 : 0)) { if (noT) danoTanque(cd.dano * 1.3); else danoJogador(cd.dano); }
      jog.tremor = Math.max(jog.tremor, 0.8 / (1 + dm / 10)); tocar.pisada(0); tocar.bracoCai(); tocar.impacto(); c.balanco = 1;
      for (let i = 0; i < 14; i++) mundo.soltarChama(c.socoX + Math.cos(i * 0.45) * R * 0.7, 0.3, c.socoZ + Math.sin(i * 0.45) * R * 0.7, 2.2, 1.1, neve);
      c.marca.visible = false; c.socos++;
      if (e2 && c.socos < 2) { c.estado = 'armando'; c.t = c.tTotal = 1.5; c.travou = false; c.maoAlt = !c.maoAlt; tocar.aviso(); }
      else { c.estado = 'tonto'; c.t = e2 ? 3.0 : 3.5; dica('O punho ficou preso no chão! Atire agora!', 4, 'tonto6'); }
    }
  } else if (c.estado === 'tonto') {
    // punho preso no chão, lanternas quase apagadas: é a hora de atirar
    soco = 1.1; livre = 0.3; tron = -0.7; aj = 1; luz = 0.03; kPose = 14;
    if (c.t <= 0) { c.estado = 'levantando'; c.t = 0.9; }
  } else if (c.estado === 'levantando') {
    olhar(alvoX, alvoZ, 3); kPose = 4;
    if (c.t <= 0) { c.estado = 'andando'; c.t = e2 ? 1.5 : 2.2; c.maoAlt = !c.maoAlt; }
  }
  if (c.estado !== 'armando' && c.estado !== 'soco') c.marca.visible = false;
  // ninguém fica dentro do corpo dele: quem está colado é empurrado para fora (mais longe quando ele ajoelha no soco)
  if (!noT && c.pos.y <= 0 && estado === 'jogando') {
    const min = 3.4 + 1.6 * c.aj;
    if (dist < min) { _pt.x = c.pos.x + dx / dist * min; _pt.z = c.pos.z + dz / dist * min; mundo.limitar(_pt, 0.5); jog.pos.x = _pt.x; jog.pos.z = _pt.z; }
  }

  // claridade na tela: sempre suavizada, para nunca dar tranco
  c.clarao += (claraoAlvo - c.clarao) * Math.min(1, dt * 4.5);
  if (c.clarao < 0.004) c.clarao = 0;

  // corpo
  c.andar = (c.andar || 0) + passo * dt * 1.1;
  const k = Math.min(1, dt * kPose), sw = passo > 0 ? Math.sin(c.andar * 2) * 0.38 : 0;
  c.aj += (aj - c.aj) * Math.min(1, dt * (aj > c.aj ? 22 : 3));
  const bS = c.maoAlt ? u.bracoE : u.bracoD, bL = c.maoAlt ? u.bracoD : u.bracoE;
  bS.rotation.x += (soco - bS.rotation.x) * k; bL.rotation.x += (livre - sw * 0.4 - bL.rotation.x) * k;
  u.tronco.rotation.x += (tron - u.tronco.rotation.x) * Math.min(1, dt * (c.estado === 'soco' ? 30 : 5));
  const kp = Math.min(1, dt * 10);
  u.pernaE.rotation.x += (sw * (1 - c.aj) + 1.15 * c.aj - u.pernaE.rotation.x) * kp; u.pernaD.rotation.x += (-sw * (1 - c.aj) - 0.85 * c.aj - u.pernaD.rotation.x) * kp;
  u.fig.position.y = -1.45 * c.aj + (passo > 0 ? Math.abs(Math.cos(c.andar * 2)) * 0.07 : 0);
  if (passo > 0 && Math.sin(c.andar * 2) * Math.sin((c.andar - passo * dt * 1.1) * 2) < 0) { tocar.pisada(dist); jog.tremor = Math.max(jog.tremor, 0.1 / (1 + dist / 8)); }
  // os quatro televisores balançam nas correntes
  c.balanco = Math.max(0, c.balanco - dt * 0.7);
  for (const tv of u.tvs) tv.p.rotation.x = Math.sin(agora * 2.1 + tv.fase) * (0.07 + 0.3 * c.balanco) + (passo > 0 ? Math.sin(c.andar * 2 + tv.fase) * 0.14 : 0) - u.tronco.rotation.x * 0.8;
  // onde o tiro acerta acompanha o corpo quando ele ajoelha e curva para a frente
  const th = -u.tronco.rotation.x, fxm = -Math.sin(c.g.rotation.y), fzm = -Math.cos(c.g.rotation.y), quadril = 2.755 - 1.45 * c.aj;
  c.esf[0].dy = 1.6 - 0.8 * c.aj;
  c.esf[1].dy = quadril + 2.14 * Math.cos(th); c.esf[1].dx = fxm * 2.14 * Math.sin(th); c.esf[1].dz = fzm * 2.14 * Math.sin(th);
  c.esf[2].dy = quadril + 4.35 * Math.cos(th); c.esf[2].dx = fxm * 4.35 * Math.sin(th); c.esf[2].dz = fzm * 4.35 * Math.sin(th);
  c.meio = c.esf[1].dy;
  // lanternas: a cor do vidro, o halo e os fachos seguem a força da luz, sempre devagar (sem piscar)
  c.luz += (luz - c.luz) * Math.min(1, dt * 3.2);
  if (c.flash > 0) c.flash -= dt;
  _corA.set(0x5a4a22); _corB.set(0xfff4c4); u.lenteMat.color.lerpColors(_corA, _corB, Math.min(1, c.luz + (c.flash > 0 ? 0.25 : 0)));
  u.haloMat.opacity = c.luz * 0.5; u.fachoMat.opacity = c.luz * 0.13;
  u.telaMat.color.set(c.estado === 'tonto' ? 0x6a5a3a : e2 ? 0xff9a40 : 0xffc860);
}
const _corA = new THREE.Color(), _corB = new THREE.Color();

// quem salta, passa voando ou investe contra o jogador passa AO LADO dele: o desenho abre para o lado em volta da
// câmera e nunca atravessa a tela. A posição que vale para tiro e dano continua a mesma.
function passarAoLado(d, fx, fz, largo, comprido) {
  if (jog.noTanque) { d.abre = 0; return; }
  const rx = d.pos.x - jog.pos.x, rz = d.pos.z - jog.pos.z, ao = rx * fx + rz * fz, lx = -fz, lz = fx, la = rx * lx + rz * lz;
  if (Math.abs(ao) > comprido + 1.5) d.ladoP = 0; else if (!d.ladoP) d.ladoP = Math.abs(la) > 0.08 ? Math.sign(la) : (d.lado || 1);
  const k = 1 - (ao / comprido) ** 2, quer = k > 0 ? largo * Math.sqrt(k) : 0, sobra = d.ladoP ? quer - la * d.ladoP : 0, emp = sobra > 0 && quer > 0 ? sobra * d.ladoP : 0;
  d.g.position.x = d.pos.x + lx * emp; d.g.position.z = d.pos.z + lz * emp;
}
function atualizarBicho(d, dt, alvo, dx, dz, dist) {
  const u = d.g.userData, cfg = d.cfg, lobo = d.classe === 'lobo', corpo = lobo ? 0.6 : 1.05;
  const agora = performance.now() * 0.001;
  let andou = 0, olhar = true, erguer = 0, alto = 0, agachar = 0, piscar = false;
  const mover = (mx, mz, v) => {
    _pt.x = d.pos.x + mx * v * dt; _pt.z = d.pos.z + mz * v * dt; mundo.limitar(_pt, corpo);
    andou = Math.hypot(_pt.x - d.pos.x, _pt.z - d.pos.z) / Math.max(dt, 1e-4); d.pos.x = _pt.x; d.pos.z = _pt.z;
  };
  const alcance = jog.noTanque ? (lobo ? 3.2 : 4.0) : (lobo ? 1.35 : 2.3);
  const ferir = k => {
    if (jog.noTanque) danoTanque(cfg.dano * k * 0.7); else danoJogador(cfg.dano * k);
    tocar.mordida(dist); soltarFaiscas(tmpV.set(d.pos.x + dx / dist * corpo, 1.2, d.pos.z + dz / dist * corpo), 5, 0xffb070, 4);
  };
  const empurrado = d.vel.x * d.vel.x + d.vel.z * d.vel.z > 0.2;
  if (empurrado) {                                      // levou o golpe: escorrega para trás (o urso, bem pouco)
    mover(d.vel.x, d.vel.z, 1); d.vel.multiplyScalar(Math.max(0, 1 - dt * 5)); andou = 0;
  }
  if (lobo) {
    // levou tiro enquanto corre: salta de lado (esquiva), no máximo uma vez a cada 1,1 s
    d.esqEspera -= dt;
    if (d.energia < d.eAnt - 0.5 && d.estado === 'vindo' && d.esqEspera <= 0) { d.esq = 0.3; d.esqEspera = 0.8; d.lado = Math.random() < 0.5 ? -1 : 1; }
    d.eAnt = d.energia;
    if (d.estado === 'vindo' && d.esq > 0) {
      d.esq -= dt; d.espera -= dt; alto = Math.sin(Math.PI * Math.max(0, d.esq) / 0.3) * 0.35; olhar = false;
      const fx = -dz / dist * d.lado + dx / dist * 0.25, fz = dx / dist * d.lado + dz / dist * 0.25, fl = Math.hypot(fx, fz);
      if (!empurrado) mover(fx / fl, fz / fl, 13); d.dirx = fx / fl; d.dirz = fz / fl;
    } else if (d.estado === 'vindo') {
      d.espera -= dt; d.zig += dt * 3.3;
      let fx, fz;
      if (dist < 5.2) { fx = -dx / dist * 0.55 - dz / dist * d.lado; fz = -dz / dist * 0.55 + dx / dist * d.lado; }       // perto demais para o bote: roda em volta e abre distância
      else { const lat = Math.sin(d.zig) * 0.8 * Math.min(1, dist / 9); fx = dx / dist - dz / dist * lat; fz = dz / dist + dx / dist * lat; }
      const fl = Math.hypot(fx, fz);
      if (!empurrado) mover(fx / fl, fz / fl, cfg.velocidade * (dist < 5.2 ? 0.8 : 1));
      if (dist < 5.2) { olhar = false; d.dirx = fx / fl; d.dirz = fz / fl; }
      // o bote sai de 5 a 7,5 m: dá tempo de ver o olho piscar e sair da frente
      if (d.espera <= 0 && dist < 7.5 && (dist >= 5.2 || d.espera < -1.5)) { d.estado = 'armando'; d.t = 0.7; tocar.rosnado(dist); }
    } else if (d.estado === 'armando') {
      agachar = 1; piscar = true;
      if (d.t <= 0) {
        d.estado = 'bote'; d.dirx = dx / dist; d.dirz = dz / dist; d.t = d.tTotal = Math.min(0.9, (dist + 2.2) / 13); d.golpeFeito = false;
      }
    } else if (d.estado === 'bote') {
      olhar = false; mover(d.dirx, d.dirz, 13);
      const k = 1 - d.t / d.tTotal; alto = Math.sin(Math.PI * Math.min(1, k)) * 0.85; erguer = 0.5 - k;
      if (!d.golpeFeito && dist < alcance) { d.golpeFeito = true; ferir(1); }
      if (d.t <= 0) { d.estado = 'recuando'; d.t = 0.8 + Math.random() * 0.4; d.lado = Math.random() < 0.5 ? -1 : 1; d.vel.set(0, 0, 0); }
    } else if (d.estado === 'recuando') {               // depois do bote (ou do golpe do jogador): foge de lado e volta
      if (!empurrado) { const fx = -dx / dist * 0.55 - dz / dist * d.lado * 0.85, fz = -dz / dist * 0.55 + dx / dist * d.lado * 0.85, fl = Math.hypot(fx, fz); if (dist < 8) mover(fx / fl, fz / fl, cfg.velocidade * 0.8); olhar = dist >= 10; d.dirx = fx / fl; d.dirz = fz / fl; }
      if (d.t <= 0) { d.estado = 'vindo'; d.espera = 0.9 + Math.random() * 0.8; }
    }
  } else {
    if (d.estado === 'vindo') {
      d.espera -= dt;
      if (!empurrado && dist > 2.2) mover(dx / dist, dz / dist, cfg.velocidade);
      if (d.espera <= 0 && dist < 13 && dist > 3.6) { d.estado = 'rugindo'; d.t = 1.0; tocar.rugido(dist); jog.tremor = Math.max(jog.tremor, 0.06); }
      else if (d.espera <= 0 && dist <= 3.6) { d.estado = 'patada'; d.t = d.tTotal = 0.6; tocar.rosnado(dist); }
    } else if (d.estado === 'rugindo') {
      erguer = 1; piscar = true;
      if (d.t <= 0) { d.estado = 'investida'; d.dirx = dx / dist; d.dirz = dz / dist; d.t = 1.7; d.golpeFeito = false; d.travou = 0; tocar.investida(); }
    } else if (d.estado === 'investida') {
      olhar = false;
      // vira só um pouco durante a corrida: quem sai de lado escapa
      const quer = Math.atan2(dx, dz), tem = Math.atan2(d.dirx, d.dirz), novo = tem + THREE.MathUtils.clamp(volta(quer - tem), -0.2 * dt, 0.2 * dt);
      d.dirx = Math.sin(novo); d.dirz = Math.cos(novo);
      mover(d.dirx, d.dirz, 13);
      if (andou < 3) d.travou += dt; else d.travou = 0;
      if (!d.golpeFeito && dist < alcance) { d.golpeFeito = true; ferir(1); jog.tremor = Math.max(jog.tremor, 0.3); }
      if (d.t <= 0 || d.travou > 0.25 || (d.golpeFeito && d.t < 1.2)) { d.estado = 'cansado'; d.t = 1.9; }
    } else if (d.estado === 'cansado') {
      agachar = 1; andou = 0;
      if (d.t <= 0) { d.estado = 'vindo'; d.espera = 0.7 + Math.random() * 0.6; }
    } else if (d.estado === 'patada') {
      erguer = 0.55 * (1 - d.t / d.tTotal); piscar = true;
      if (d.t <= 0) { if (dist < alcance + 0.7) ferir(0.7); d.estado = 'vindo'; d.espera = 1.5; }
    } else if (d.estado === 'recuando') { if (d.t <= 0) { d.estado = 'vindo'; d.espera = 0.6; } }
  }
  for (const o of drones) {                             // não se embolam
    if (o === d || !o.ativo || !o.chao || o.arv) continue;
    const sx = d.pos.x - o.pos.x, sz = d.pos.z - o.pos.z, sd = Math.hypot(sx, sz), min = corpo + (o.bicho && o.classe === 'urso' ? 1.05 : 0.6);
    if (sd < min && sd > 0.001 && d.estado !== 'bote' && d.estado !== 'investida') { d.pos.x += sx / sd * dt * 2; d.pos.z += sz / sd * dt * 2; }
  }
  // luzes: olhos vermelhos; piscam branco no aviso do ataque; apagam um pouco quando o urso está cansado
  if (d.flash > 0) { d.flash -= dt; u.luzMat.color.set(0xffffff); }
  else if (piscar) u.luzMat.color.set(Math.sin(agora * 34) > 0 ? 0xffffff : u.corLuz);
  else if (d.estado === 'cansado') u.luzMat.color.set(0x7a3a1a);
  else u.luzMat.color.set(u.corLuz);
  d.alto += (alto - d.alto) * Math.min(1, dt * 18);
  d.erguido += (erguer - d.erguido) * Math.min(1, dt * (lobo ? 12 : 5));
  d.pos.y = d.base + d.alto + (lobo ? 0 : d.erguido * 0.45);
  d.g.position.set(d.pos.x, 0, d.pos.z);
  const rumo = olhar ? Math.atan2(-dx, -dz) : Math.atan2(-d.dirx, -d.dirz);
  d.yaw += volta(rumo - d.yaw) * Math.min(1, dt * (lobo ? 10 : 5));
  d.g.rotation.y = d.yaw;
  // esqueleto: trote, galope, agachada, bote do lobo e o urso em pé. As patas pisam sempre no chão.
  animarBicho(d.g, dt, { v: d.estado === 'bote' ? 0 : andou, agachar: agachar > 0, bote: d.estado === 'bote' ? 1 - d.t / d.tTotal : null, erguer: lobo ? 0 : d.erguido, yaw: d.yaw, dist, dano: Math.max(0, d.flash || 0) * 4 });
  u.fig.position.y = d.alto;
  passarAoLado(d, -Math.sin(d.yaw), -Math.cos(d.yaw), lobo ? 1.0 : 1.35, lobo ? 2.6 : 3.4);
}
function dispararLaser(d, dist) {
  const u = d.g.userData, cfg = d.cfg;
  d.g.updateMatrixWorld(true);
  const origem = u.fig.localToWorld(new THREE.Vector3().copy(u.boca));
  const noT = jog.noTanque, tempo = dist / cfg.velocidadeTiro;
  const vx = noT ? -Math.sin(tanque.rumo) * tanque.vel : jog.vx, vz = noT ? -Math.cos(tanque.rumo) * tanque.vel : jog.vz;
  // mira um pouco à frente de quem está correndo, mas não tudo: quem muda de direção escapa
  const alvo = _vL.set((noT ? tanque.pos.x : jog.pos.x) + vx * tempo * 0.3, noT ? 1.9 : 1.15, (noT ? tanque.pos.z : jog.pos.z) + vz * tempo * 0.3);
  const v = alvo.sub(origem).normalize().multiplyScalar(cfg.velocidadeTiro);
  const g = criarTiroLaser(); g.position.copy(origem); g.lookAt(_olharPara.copy(origem).add(v));
  cena.add(g);
  tirosInimigos.push({ g, v: v.clone(), vida: 2.6, preso: 0, dano: cfg.dano, laser: true, livre: 0.14 });
  soltarFaiscas(origem, 2, 0xff8a4a, 2, 0.14);
  tocar.laserTiro(dist);
}
function atualizarSoldado(d, dt, alvo, dx, dz, dist) {
  const u = d.g.userData, cfg = d.cfg;
  let andou = 0, mirar = false;
  if (d.flash > 0) { d.flash -= dt; u.luzMat.color.set(0xffffff); } else u.luzMat.color.set(u.corLuz);
  const mover = (mx, mz, v) => {
    _pt.x = d.pos.x + mx * v * dt; _pt.z = d.pos.z + mz * v * dt; mundo.limitar(_pt, 0.5);
    andou = Math.hypot(_pt.x - d.pos.x, _pt.z - d.pos.z) / Math.max(dt, 1e-4); d.pos.x = _pt.x; d.pos.z = _pt.z;
  };
  if (d.arv) {
    // ---- atirador escondido: gira em volta do tronco para ficar sempre do lado oposto ao do alvo
    const a = d.arv, tras = Math.atan2(a.z - alvo.z, a.x - alvo.x), erro = volta(tras - d.angArv), antes = d.angArv, foraAntes = d.fora;
    if (d.estado === 'escondido') {
      const giro = cfg.giro * dt; d.angArv += THREE.MathUtils.clamp(erro, -giro, giro);
      d.fora += (0 - d.fora) * Math.min(1, dt * 7);
      d.espera -= dt;
      if (d.espera <= 0 && dist < 34 && Math.abs(erro) < 0.6) { d.estado = 'saindo'; d.t = 0.4; d.lado = Math.random() < 0.5 ? -1 : 1; }
    } else if (d.estado === 'saindo') {
      d.fora += (1 - d.fora) * Math.min(1, dt * 9);
      if (d.t <= 0) { d.estado = 'mirando'; d.t = 0.85; tocar.laserMira(dist); }
    } else if (d.estado === 'mirando') {
      d.fora += (1 - d.fora) * Math.min(1, dt * 9); mirar = true;
      if (d.t <= 0) { dispararLaser(d, dist); d.estado = 'atirou'; d.t = 0.5; }
    } else if (d.estado === 'atirou') {
      if (d.t <= 0) { d.estado = 'escondido'; d.espera = cfg.pausa * (0.8 + Math.random() * 0.5); }
    } else if (d.estado === 'recuando') {             // levou o golpe: fica um instante fora do esconderijo
      d.fora += (1 - d.fora) * Math.min(1, dt * 9);
      if (d.t <= 0) { d.estado = 'escondido'; d.espera = 1.4; }
    }
    const R = a.r + 0.62, ca = Math.cos(d.angArv), sa = Math.sin(d.angArv), lat = d.lado * d.fora * 1.4;
    d.pos.x = a.x + ca * R - sa * lat; d.pos.z = a.z + sa * R + ca * lat;
    andou = (Math.abs(d.angArv - antes) * R + Math.abs(d.fora - foraAntes) * 1.4) / Math.max(dt, 1e-4);
  } else if (d.estado === 'vindo') {
    d.espera -= dt;
    if (dist > d.alcance) mover(dx / dist, dz / dist, cfg.velocidade);
    else if (dist < 5) mover(-dx / dist, -dz / dist, cfg.velocidade * 0.7);
    else mover(-dz / dist * d.lado, dx / dist * d.lado, cfg.velocidade * 0.55);            // passo de lado, para não ser alvo parado
    if (d.espera <= 0 && dist < d.alcance + 6) { d.estado = 'mirando'; d.t = 0.8; d.tiros = cfg.tiros || 1; tocar.laserMira(dist); }
  } else if (d.estado === 'mirando') {
    mirar = true;
    if (d.t <= 0) { d.estado = 'atirando'; d.t = 0; }
  } else if (d.estado === 'atirando') {
    mirar = d.tiros > 0;
    if (d.t <= 0 && d.tiros > 0) { dispararLaser(d, dist); d.tiros--; d.t = 0.3; }
    else if (d.t <= 0) { d.estado = 'vindo'; d.espera = 1.7 + Math.random() * 1.5; d.lado = Math.random() < 0.5 ? -1 : 1; d.baixoT = 0.55; }
  } else if (d.estado === 'recuando') {               // levou o golpe: escorrega para trás
    mover(d.vel.x, d.vel.z, 1); d.vel.multiplyScalar(Math.max(0, 1 - dt * 4)); andou = 0;
    if (d.t <= 0) { d.estado = 'vindo'; d.espera = 0.9; }
  }
  if (!d.arv) for (const o of drones) {               // não se embolam
    if (o === d || !o.ativo || !o.chao) continue;
    const sx = d.pos.x - o.pos.x, sz = d.pos.z - o.pos.z, sd = Math.hypot(sx, sz);
    if (sd < 1.2 && sd > 0.001) { d.pos.x += sx / sd * dt * 1.6; d.pos.z += sz / sd * dt * 1.6; }
  }
  d.pos.y = 1.15;
  d.g.position.set(d.pos.x, 0, d.pos.z);
  d.yaw += volta(Math.atan2(-(alvo.x - d.pos.x), -(alvo.z - d.pos.z)) - d.yaw) * Math.min(1, dt * 7);
  d.g.rotation.y = d.yaw;
  // pernas: passo com joelho dobrando
  const amp = Math.min(1, andou / 2) * 0.55;
  d.passo += Math.min(andou, 5) * dt * 2.7;
  const sn = Math.sin(d.passo);
  u.pernaE.rotation.x += (sn * amp - u.pernaE.rotation.x) * Math.min(1, dt * 14);
  u.pernaD.rotation.x += (-sn * amp - u.pernaD.rotation.x) * Math.min(1, dt * 14);
  u.joelhoE.rotation.x = -Math.max(0, -sn) * amp * 1.3; u.joelhoD.rotation.x = -Math.max(0, sn) * amp * 1.3;
  u.fig.position.y = Math.abs(Math.cos(d.passo)) * amp * 0.05 - (d.estado === 'escondido' ? 0.06 : 0);
  // robô de escudo: escudo levantado enquanto anda (a bala não passa); ele baixa para mirar e atirar, e é aí que leva o tiro
  if (u.escudo) {
    if (d.baixoT > 0) d.baixoT -= dt;
    d.escudoAlto = d.estado === 'vindo' && !(d.baixoT > 0);
    const k0 = d.escudoK ?? 1, k = d.escudoK = k0 + ((d.escudoAlto ? 1 : 0) - k0) * Math.min(1, dt * 9), e = u.escudo;
    e.position.set(-0.06 - (1 - k) * 0.62, 1.28 - (1 - k) * 0.24, -0.66 + (1 - k) * 0.42); e.rotation.y = (1 - k) * 1.25;
    if (d.escudoFlash > 0) d.escudoFlash -= dt;
    e.userData.placaMat.opacity = (d.escudoFlash > 0 ? 0.95 : 0.42) * (0.3 + 0.7 * k);
  }
  // linha vermelha da mira: avisa de onde vem o tiro
  u.mira.visible = mirar;
  if (mirar) {
    const ay = alvo.y - (jog.noTanque ? 0.5 : 0.3);
    u.mira.lookAt(alvo.x, ay, alvo.z);
    u.mira.scale.z = Math.max(0.5, Math.hypot(dist, 0.3) - 1.0) / 0.95;
  }
}

// ---------------------------------------------------------------- chefe da fase 3: Caixa de Som Gigante
// Anda devagar atrás do jogador e solta ondas de som pelo chão. Cada onda é um anel com duas aberturas: quem está
// na abertura (ou atrás de uma pedra) não leva dano. Depois de duas ondas os falantes esquentam e ele para (hora de
// atirar). Na segunda etapa o braço cai e o cabo vira um fio elétrico no chão: encostar tira energia do jogador e
// desliga o tanque até a próxima tentativa.
const ONDA = { abertura1: 1.75, abertura2: 1.35 };
function pontosDoFio() { const A = D.arena; return { ax: A.x - 9, az: A.z + 1, bx: A.x + 9, bz: A.z + 1 }; }
function distSegmento(px, pz, f) {
  const dx = f.bx - f.ax, dz = f.bz - f.az, L = dx * dx + dz * dz || 1;
  const t = THREE.MathUtils.clamp(((px - f.ax) * dx + (pz - f.az) * dz) / L, 0, 1);
  return Math.hypot(px - f.ax - dx * t, pz - f.az - dz * t);
}
function ligarFio() {
  if (fio) return;
  const F = pontosDoFio(), g = criarFio(F.ax, F.az, F.bx, F.bz);
  cena.add(g);
  fio = { ...F, g, tick: 0, zum: 0 };
}
function soltarBraco(jaCaido) {
  const u = chefe.g.userData;
  if (!chefe.bracoSolto) {
    chefe.g.updateMatrixWorld(true);
    const de = u.bracoE.getWorldPosition(new THREE.Vector3());
    u.bracoE.removeFromParent(); u.toco.visible = true;
    u.bracoE.scale.setScalar(1.1); u.bracoE.position.copy(de); cena.add(u.bracoE);
    chefe.bracoSolto = { g: u.bracoE, de, k: 0, caiu: false };
  }
  if (jaCaido && !chefe.bracoSolto.caiu) {
    const F = pontosDoFio(), bs = chefe.bracoSolto;
    bs.caiu = true; bs.g.position.set(F.ax - 3.2, 0.3, F.az); bs.g.rotation.set(0, 0, Math.PI / 2);
    ligarFio();
  }
}
function limparOndasSom() {
  for (const o of ondasSom) { cena.remove(o.m); o.m.material.dispose(); }
  ondasSom = [];
  if (chefe && chefe.previa) chefe.previa.visible = false;
}
// tem pedra ou árvore grossa entre a caixa de som e o jogador?
function abrigado(ox, oz, px, pz) {
  const dx = px - ox, dz = pz - oz, L2 = dx * dx + dz * dz || 1;
  for (const b of mundo.obstaculos) {
    if (!b.ativo || b.t !== 'c') continue;
    const t = ((b.ax - ox) * dx + (b.az - oz) * dz) / L2;
    if (t < 0.05 || t > 1) continue;
    if (Math.hypot(ox + dx * t - b.ax, oz + dz * t - b.az) < b.r && Math.hypot(px - b.ax, pz - b.az) < b.r + 5) return true;
  }
  return false;
}
function emitirOnda(c, ang, abertura, vel) {
  const m = new THREE.Mesh(geoOnda(abertura), materialOnda());
  m.position.set(c.pos.x, 0, c.pos.z); m.rotation.y = ang; m.frustumCulled = false;
  cena.add(m);
  const o = { m, x: c.pos.x, z: c.pos.z, R: 2.4, Rant: 0, ang, abertura, vel, max: 48, pegou: false, dano: fase.chefeDados.dano };
  ondasSom.push(o);
  tocar.ondaSonora(); jog.tremor = Math.max(jog.tremor, 0.22);
  return o;
}
function atualizarOndasSom(dt) {
  for (let i = ondasSom.length - 1; i >= 0; i--) {
    const o = ondasSom[i];
    o.Rant = o.R; o.R += o.vel * dt;
    o.m.scale.set(o.R, 1 + Math.sin(o.R * 1.6) * 0.14, o.R);
    o.m.material.opacity = 0.5 * Math.min(1, (o.max - o.R) / 12);
    if (!o.pegou && estado === 'jogando') {
      const noT = jog.noTanque, px = noT ? tanque.pos.x : jog.pos.x, pz = noT ? tanque.pos.z : jog.pos.z;
      const d = Math.hypot(px - o.x, pz - o.z), folga = noT ? 1.5 : 0.3;
      if (o.R >= d - folga) {
        o.pegou = true;
        // o anel tem duas aberturas, uma de cada lado; muito perto da caixa de som não tem para onde fugir
        const local = Math.atan2(px - o.x, pz - o.z) - o.ang;
        const ate = Math.min(Math.abs(volta(local - Math.PI / 2)), Math.abs(volta(local + Math.PI / 2)));
        const livre = d > 3 && (ate < o.abertura / 2 + (noT ? -0.04 : 0.07) || (!noT && abrigado(o.x, o.z, px, pz)));
        if (!livre) { if (noT) danoTanque(o.dano * 1.2); else danoJogador(o.dano); tocar.impacto(); }
      }
    }
    if (o.R >= o.max) { cena.remove(o.m); o.m.material.dispose(); ondasSom.splice(i, 1); }
  }
}
function atualizarFio(dt) {
  if (!fio) return;
  fio.g.userData.atualizar(dt);
  fio.tick -= dt; fio.zum -= dt;
  const noT = jog.noTanque, px = noT ? tanque.pos.x : jog.pos.x, pz = noT ? tanque.pos.z : jog.pos.z;
  const d = distSegmento(px, pz, fio);
  if (fio.zum <= 0 && d < 16) {
    fio.zum = 0.5 + Math.random() * 0.9; tocar.zumbidoFio(d * 2);
    const k = Math.random(); soltarFaiscas(tmpV.set(fio.ax + (fio.bx - fio.ax) * k, 0.3, fio.az + (fio.bz - fio.az) * k), 3, 0x9fdcff, 3, 0.16);
  }
  if (estado !== 'jogando' || chefe.estado === 'derrotado') return;
  if (noT) {
    if (d < 2.3 && !tanque.desativado) {
      // o tanque encostou no fio: desliga pelo resto da tentativa e o jogador desce para seguir com a AK-47
      tanque.desativado = true; tocar.choque(); jog.tremor = Math.max(jog.tremor, 0.5); flashDano(0.5);
      soltarFaiscas(tmpV.set(tanque.pos.x, 1.2, tanque.pos.z), 14, 0x9fdcff, 7, 0.3);
      sairTanque(false);
      if (distSegmento(jog.pos.x, jog.pos.z, fio) < 1.6) { jog.pos.z += (jog.pos.z >= fio.az ? 1 : -1) * 2.2; mundo.limitar(jog.pos, 0.45); }
      fio.tick = 1.2;
      dica('O fio elétrico desligou o tanque! Continue a pé com a AK-47.', 6);
    }
  } else if (d < 0.8 && fio.tick <= 0) {
    fio.tick = 0.7; danoJogador(fase.chefeDados.choque || 8); tocar.choque();
    soltarFaiscas(tmpV.set(jog.pos.x, 0.4, jog.pos.z), 8, 0x9fdcff, 5, 0.2);
  }
}
function logicaCaixaSom(c, dt, A, naArena, alvoX, alvoZ, dx, dz, dist) {
  const u = c.g.userData, agora = performance.now() * 0.001, e2 = c.fase2;
  let vel = 0, brilho = 0.1, pulso = 0, inclina = 0, baixa = 0, olhar = true;
  c.estrelas.visible = c.estado === 'esfriando'; c.anelAviso.visible = false;
  if (c.estrelas.visible) c.estrelas.rotation.y += dt * 5;
  const irPara = (x, z, v) => {
    const ex = x - c.pos.x, ez = z - c.pos.z, ed = Math.hypot(ex, ez);
    if (ed < 0.5) return true;
    const p = Math.min(ed, v * dt); c.pos.x += ex / ed * p; c.pos.z += ez / ed * p; vel = v;
    return false;
  };
  const abertura = e2 ? ONDA.abertura2 : ONDA.abertura1;
  // de que lado fica a abertura: um pouco fora de onde o jogador está, para ele ter de correr até ela
  const escolherAngulo = () => Math.atan2(alvoX - c.pos.x, alvoZ - c.pos.z) + c.ladoOnda * (abertura / 2 + 0.12 + Math.random() * 0.22) - Math.PI / 2;
  const foraDaArena = !naArena && Math.hypot(jog.pos.x - A.x, jog.pos.z - A.z) > A.r + 1;
  if (c.estado === 'entrada') {
    // cai do céu e pousa com um baque
    if (c.pos.y > 0) {
      c.vy -= 38 * dt; c.pos.y += c.vy * dt;
      if (c.pos.y <= 0) {
        c.pos.y = 0; c.vy = 0; jog.tremor = Math.max(jog.tremor, 0.6); tocar.pisada(0); tocar.explosao(dist);
        for (let i = 0; i < 8; i++) mundo.soltarChama(c.pos.x + Math.cos(i * 0.8) * 2.2, 0.3, c.pos.z + Math.sin(i * 0.8) * 2.2, 2.2, 1.2, 'poeira');
      }
    }
    if (c.t <= 0 && c.pos.y <= 0) { c.estado = 'andando'; c.t = 2.2; c.serie = 0; }
  } else if (c.estado === 'recuando') {
    // começo da segunda etapa: vai até o canto onde o braço vai cair
    const F = pontosDoFio();
    if (irPara(F.ax - 3, F.az - 4.5, 7.5) || c.t <= 0) { c.estado = 'quebrando'; c.t = 1.9; tocar.aviso(); }
    olhar = false; c.g.rotation.y += volta(Math.atan2(-(F.ax - 3 - c.pos.x), -(F.az - 4.5 - c.pos.z)) - c.g.rotation.y) * Math.min(1, dt * 5);
  } else if (c.estado === 'quebrando') {
    const F = pontosDoFio();
    u.corpo.rotation.z = Math.sin(agora * 34) * 0.035;
    if (c.t < 1.4 && !c.bracoSolto) { soltarBraco(false); tocar.choque(); soltarFaiscas(c.bracoSolto.de, 14, 0x9fdcff, 7, 0.3); }
    const bs = c.bracoSolto;
    if (bs && !bs.caiu) {
      bs.k = Math.min(1, bs.k + dt / 0.75);
      const k = bs.k;
      bs.g.position.set(bs.de.x + (F.ax - 3.2 - bs.de.x) * k, bs.de.y + (0.3 - bs.de.y) * k * k, bs.de.z + (F.az - bs.de.z) * k);
      bs.g.rotation.set(Math.sin(k * 7) * 0.3 * (1 - k), 0, Math.PI / 2 * k);
      if (k >= 1) {
        bs.caiu = true; tocar.bracoCai(); jog.tremor = Math.max(jog.tremor, 0.45);
        for (let i = 0; i < 6; i++) mundo.soltarChama(F.ax - 2 + i * 0.5, 0.3, F.az + (Math.random() - 0.5), 1.8, 1.1, 'poeira');
        ligarFio();
        dica('O braço caiu e o fio ficou solto no chão! Não pise no fio: ele dá choque e desliga o tanque.', 8, 'fio');
      }
    }
    if (c.t <= 0 && bs && bs.caiu) { u.corpo.rotation.z = 0; c.estado = 'andando'; c.t = 1.6; c.serie = 0; c.rajadas = 0; }
  } else if (foraDaArena) {
    // o jogador saiu da arena: o chefe espera no meio
    irPara(A.x, A.z - 5, 2.6);
    if (c.estado !== 'esfriando') { c.estado = 'andando'; c.t = Math.max(c.t, 1.5); }
  } else if (c.estado === 'andando') {
    if (dist > 13) irPara(alvoX, alvoZ, e2 ? 3.5 : 2.7);
    if (c.t <= 0 && dist < 32) {
      c.estado = 'aviso'; c.t = e2 ? 1.0 : 1.25; c.durAviso = c.t;
      c.ladoOnda = Math.random() < 0.5 ? -1 : 1; c.angOnda = escolherAngulo();
      tocar.ondaAviso();
    }
  } else if (c.estado === 'aviso') {
    // os falantes acendem e a prévia do anel mostra de que lado ficam as aberturas
    pulso = 1 - c.t / c.durAviso; brilho = 0.45 + 0.55 * Math.abs(Math.sin(c.t * 13)); inclina = -0.1;
    if (c.t <= 0) { c.estado = 'onda'; c.serie = e2 ? 3 : 1; c.lancT = 0; }
  } else if (c.estado === 'onda') {
    brilho = 1; pulso = 1; inclina = 0.14;
    c.lancT -= dt;
    if (c.lancT <= 0 && c.serie > 0) {
      const o = emitirOnda(c, c.angOnda, abertura, (fase.chefeDados.velocidadeOnda || 8) * (e2 ? 1.15 : 1));
      if (dist < 3) { o.pegou = true; if (jog.noTanque) danoTanque(o.dano * 1.2); else danoJogador(o.dano); }      // colado na caixa de som não tem abertura
      c.serie--; c.lancT = 0.9;
      if (c.serie > 0) c.angOnda = escolherAngulo();
    } else if (c.lancT <= 0) {
      c.rajadas++;
      if (c.rajadas >= 2) {
        c.rajadas = 0; c.estado = 'esfriando'; c.t = e2 ? 2.7 : 3.1;
        dica('Os falantes esquentaram e ele parou. Atire agora!', 3.5, 'esfriando');
      } else { c.estado = 'andando'; c.t = e2 ? 1.5 : 2.3; }
    }
  } else if (c.estado === 'esfriando') {
    baixa = 0.55; inclina = 0.2; brilho = 0.04;
    u.cabeca.rotation.z = Math.sin(agora * 9) * 0.07;
    if (Math.random() < dt * 10) mundo.soltarChama(c.pos.x + (Math.random() - 0.5) * 1.6, 7 + Math.random(), c.pos.z + (Math.random() - 0.5) * 1.6, 2, 1.4, 'fumaca');
    if (c.t <= 0) { u.cabeca.rotation.z = 0; c.estado = 'andando'; c.t = e2 ? 1.2 : 1.8; }
  }
  // prévia do anel (parada em volta dele durante o aviso)
  if (c.estado === 'aviso') {
    if (!c.previa) { c.previa = new THREE.Mesh(geoOnda(abertura), materialOnda()); c.previa.frustumCulled = false; cena.add(c.previa); }
    if (c.previa.geometry !== geoOnda(abertura)) c.previa.geometry = geoOnda(abertura);
    c.previa.visible = true; c.previa.position.set(c.pos.x, 0, c.pos.z); c.previa.rotation.y = c.angOnda;
    c.previa.scale.set(2.6 + pulso * 1.2, 0.7, 2.6 + pulso * 1.2); c.previa.material.opacity = 0.25 + 0.3 * pulso;
  } else if (c.previa) c.previa.visible = false;
  // corpo: caminhada pesada, falantes pulsando, luz dos falantes
  if (vel > 0) {
    const antes = Math.sin(c.andar); c.andar += vel * dt * 0.95;
    if (antes * Math.sin(c.andar) <= 0) {               // cada pisada
      tocar.pisada(dist); if (dist < 16) jog.tremor = Math.max(jog.tremor, 0.16 / (1 + dist / 12));
      mundo.soltarChama(c.pos.x, 0.25, c.pos.z, 1.4, 0.9, 'poeira');
    }
  }
  const sn = Math.sin(c.andar), amp = vel > 0 ? 0.42 : 0;
  u.pernaE.rotation.x += (sn * amp - u.pernaE.rotation.x) * Math.min(1, dt * 8);
  u.pernaD.rotation.x += (-sn * amp - u.pernaD.rotation.x) * Math.min(1, dt * 8);
  u.bracoD.rotation.x += ((c.estado === 'aviso' ? -0.5 : sn * amp * 0.7) - u.bracoD.rotation.x) * Math.min(1, dt * 8);
  if (!c.bracoSolto) u.bracoE.rotation.x += ((c.estado === 'aviso' ? -0.5 : -sn * amp * 0.7) - u.bracoE.rotation.x) * Math.min(1, dt * 8);
  u.corpo.position.y += (Math.abs(Math.cos(c.andar)) * amp * 0.2 - baixa - u.corpo.position.y) * Math.min(1, dt * 6);
  u.corpo.rotation.x += (inclina - u.corpo.rotation.x) * Math.min(1, dt * 6);
  const bate = 1 + pulso * Math.sin(agora * 46) * 0.3;
  for (const cone of u.cones) cone.scale.z = bate;
  u.anelMat.color.setRGB(0.16 + brilho * 0.84, 0.07 + brilho * 0.5, 0.03 + brilho * 0.14);
  if (c.flash > 0) { c.flash -= dt; u.anelMat.color.set(0xffffff); }
  if (olhar && c.pos.y <= 0.01) c.g.rotation.y += volta(Math.atan2(-dx, -dz) - c.g.rotation.y) * Math.min(1, dt * (e2 ? 3.2 : 2.4));
  chefeNaArena(c, A);
}

// ---------------------------------------------------------------- aliado
function atualizarAliado(dt) {
  const a = aliado;
  // rastro de onde o jogador passou (o aliado anda por ele: nunca atravessa árvore caída)
  const ult = rastro[rastro.length - 1];
  if (Math.hypot(jog.pos.x - ult.x, jog.pos.z - ult.z) > 1.2) {
    rastro.push({ x: jog.pos.x, z: jog.pos.z });
    if (rastro.length > 400) { rastro.shift(); a.idx = Math.max(0, a.idx - 1); }
  }
  const distJog = Math.hypot(jog.pos.x - a.pos.x, jog.pos.z - a.pos.z);
  if (distJog > 34) {
    // ficou muito para trás (tanque é rápido): reaparece alguns metros atrás do jogador
    let i = rastro.length - 1;
    while (i > 0 && Math.hypot(rastro[i].x - jog.pos.x, rastro[i].z - jog.pos.z) < 7) i--;
    a.pos.set(rastro[i].x, 0, rastro[i].z); a.idx = i;
  }
  let andando = false;
  const longe = jog.noTanque ? 7 : 4.5;
  if (distJog > longe) {
    while (a.idx < rastro.length - 1 && Math.hypot(rastro[a.idx].x - a.pos.x, rastro[a.idx].z - a.pos.z) < 0.9) a.idx++;
    const p = rastro[a.idx];
    const ex = p.x - a.pos.x, ez = p.z - a.pos.z, ed = Math.hypot(ex, ez);
    if (ed > 0.05) {
      const vel = distJog > 12 ? 9 : 6.3;
      const passo = Math.min(ed, vel * dt);
      a.pos.x += ex / ed * passo; a.pos.z += ez / ed * passo;
      a.yaw = Math.atan2(-ex, -ez); andando = true;
    }
  }
  mundo.limitar(a.pos, 0.35);

  // mira e atira com a escopeta
  a.espera -= dt;
  let alvo = null, md = 24;
  for (const d of drones) if (d.ativo && !escondido(d) && !d.escudoAlto) { const k = d.pos.distanceTo(a.pos); if (k < md) { md = k; alvo = d; } }
  if (!alvo && chefe.ativo && chefe.estado !== 'derrotado' && chefe.estado !== 'entrada' && chefe.pos.distanceTo(a.pos) < 28) alvo = chefe;
  if (alvo) {
    a.yaw = Math.atan2(-(alvo.pos.x - a.pos.x), -(alvo.pos.z - a.pos.z));
    if (a.espera <= 0) {
      a.espera = BASE.intervaloAliado * (0.85 + Math.random() * 0.3);
      tocar.escopeta(distJog);
      const boca = tmpV.set(a.pos.x - Math.sin(a.yaw) * 0.8, 0.99, a.pos.z - Math.cos(a.yaw) * 0.8);
      const centro = alvo.tipo === 'chefe' ? (alvo.alvoV ? tmpV2.copy(alvo.alvoV) : tmpV2.set(alvo.pos.x, alvo.pos.y + alvo.meio, alvo.pos.z)) : tmpV2.copy(alvo.pos);
      for (let i = 0; i < 3; i++) traco(boca, new THREE.Vector3(centro.x + (Math.random() - 0.5) * 1.2, centro.y + (Math.random() - 0.5) * 1.2, centro.z + (Math.random() - 0.5) * 1.2), 0xffb060);
      a.clarao = 0.12;
      if (Math.random() < 0.75) causarDano(alvo, alvo.tipo === 'chefe' ? 5 : BASE.danoAliado, centro, 'aliado');
    }
  }
  a.anim += dt * (andando ? 9 : 0);
  const u = a.g.userData;
  u.pernaE.rotation.x = andando ? Math.sin(a.anim) * 0.5 : 0;
  u.pernaD.rotation.x = andando ? -Math.sin(a.anim) * 0.5 : 0;
  // o joelho dobra quando a perna vem de trás para a frente
  u.joelhoE.rotation.x = andando ? -(0.12 + 0.6 * Math.max(0, Math.cos(a.anim))) : 0;
  u.joelhoD.rotation.x = andando ? -(0.12 + 0.6 * Math.max(0, -Math.cos(a.anim))) : 0;
  a.g.rotation.y += ((a.yaw - a.g.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 8);
  a.g.position.y = andando ? Math.abs(Math.sin(a.anim)) * 0.05 : 0;
  a.clarao = Math.max(0, a.clarao - dt);
  u.conjunto.position.z = a.clarao * 0.6;
  u.conjunto.rotation.z = andando ? Math.sin(a.anim) * 0.035 : 0;                 // balanço do tronco ao andar
  u.cabeca.rotation.x = andando ? Math.sin(a.anim * 2) * 0.03 : 0;                      // coice da escopeta: braços e arma recuam juntos
}

// ---------------------------------------------------------------- jogador
function danoJogador(v) {
  if (jog.protecao > 0 || estado !== 'jogando') return;
  jog.energia -= v; jog.tremor = 0.18; flashDano(1);
  tocar.dano();
  if (jog.energia <= 0) { jog.energia = 0; perderVida(); }
}
let danoT = 0;
function flashDano(f) { danoT = 0.25 * f; $('danoTela').style.opacity = String(0.9 * f); }

function perderVida() {
  jog.vidas--; tocar.vida(); estado = 'morto'; soltarTudo(); som.motor(false);
  if (jog.noTanque) { jog.noTanque = false; tanque.g.userData.torre.visible = true; document.body.classList.remove('noTanque'); }
  if (jog.vidas <= 0) {
    aviso('Suas vidas acabaram.\nA fase vai recomeçar!', 2.8);
    agendar(2.8, () => { comecarFase(numFase); });
  } else {
    aviso(`Você perdeu uma vida!\n${jog.vidas === 1 ? 'Resta 1 vida' : 'Restam ' + jog.vidas + ' vidas'}`, 2);
    agendar(1.9, () => {
      colocarNoCheckpoint(); estado = 'jogando';
      const recupera = jog.chefeCp && chefe.ativo && chefe.estado !== 'derrotado' && chefe.energia < chefe.max;
      if (recupera) { chefe.energia = Math.min(chefe.max, chefe.energia + chefe.max * BASE.chefeRecupera); chefe.ajudaT = undefined; barraDoChefe(); }
      aviso(recupera ? 'O chefe recuperou energia!' : 'Vamos de novo!', recupera ? 1.8 : 1.2, true); salvarPartida();
    });
  }
}

function atualizarMarcos() {
  mundo.marcos.forEach((m, i) => m.luzM.color.set(i <= jog.cp ? 0x5bff7a : 0x777777));
}

const difAng = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const limite = (v, m) => v < -m ? -m : v > m ? m : v;
const _alvoMira = new THREE.Vector3();

// Ajuda de mira no toque: perto de um robô a mira anda mais devagar e é puxada de leve para ele.
function ajudaMira(dt, mexendo) {
  let ma = 0.17, achou = false;
  direcaoOlhar(dirTiro, jog.yaw, jog.pitch);
  const o = camera.position;
  for (const a of alvosAtivos()) if (!escondido(a)) for (const e of esferasDe(a)) {
    tmpV.subVectors(e.c, o); const d = tmpV.length();
    if (d > 45 || d < 0.5) continue;
    const ang = Math.acos(Math.min(1, tmpV.dot(dirTiro) / d));
    if (ang < ma) { ma = ang; achou = true; _alvoMira.copy(e.c); }
  }
  if (!achou) return 1;
  const k = 1 - ma / 0.17;
  if (mexendo && ma > 0.02) {             // só puxa quando o dedo não está arrastando a mira
    const dx = _alvoMira.x - o.x, dy = _alvoMira.y - o.y, dz = _alvoMira.z - o.z;
    jog.yaw += limite(difAng(Math.atan2(-dx, -dz), jog.yaw), 0.8 * k * dt);
    jog.pitch += limite(Math.atan2(dy, Math.hypot(dx, dz)) - jog.pitch, 0.6 * k * dt);
  }
  return 1 - 0.45 * k;
}

function atualizarJogador(dt) {
  const mv = lerMovimento();
  const forca = Math.hypot(mv.x, mv.y);
  if (forca) $('controles').classList.add('joyUsado');
  const toque = entrada.usouToque;
  const sens = (toque ? Math.PI * 1.15 / Math.max(innerWidth, 480) : 0.0024) * dados.mira;
  // no toque, o giro é suavizado em poucos quadros (tira o tranco do dedo)
  jog.olhX += entrada.olharX * sens; jog.olhY += entrada.olharY * sens;
  entrada.olharX = entrada.olharY = 0;
  const kOlhar = toque ? Math.min(1, dt * 26) : 1;
  let gx = jog.olhX * kOlhar, gy = jog.olhY * kOlhar;
  jog.olhX -= gx; jog.olhY -= gy;
  jog.giroTotal += Math.abs(gx) + Math.abs(gy);

  if (entrada.acao) {
    entrada.acao = false;
    if (jog.noTanque) sairTanque(); else if (pertoDoTanque()) entrarTanque();
  }
  if (entrada.golpe) { entrada.golpe = false; golpe(); }
  if (entrada.pausa) { entrada.pausa = false; pausar(); return; }

  jog.esperaTiro -= dt; jog.esperaGolpe -= dt; jog.esperaClique -= dt; tanque.espera -= dt;
  jog.protecao -= dt; jog.batida -= dt;

  if (!jog.noTanque) {
    if (toque) {
      const arrastando = Math.abs(gx) + Math.abs(gy) > 0.0015;       // quem manda na mira é o dedo: a ajuda só puxa com o dedo parado
      const f = ajudaMira(dt, !arrastando && (forca > 0.1 || entrada.atirando)); gx *= arrastando ? Math.max(f, 0.8) : f; gy *= arrastando ? Math.max(f, 0.8) : f;
    }
    jog.yaw -= gx; jog.pitch = THREE.MathUtils.clamp(jog.pitch - gy, -1.2, 1.2);
    jog.balX = limite(jog.balX + gx * 0.5, 0.07); jog.balY = limite(jog.balY + gy * 0.5, 0.05);
    const fx = -Math.sin(jog.yaw), fz = -Math.cos(jog.yaw), rx = Math.cos(jog.yaw), rz = -Math.sin(jog.yaw);
    const v = BASE.velocidadeJogador * (jog.frio > 0 ? 0.62 : 1);      // coberto de neve: anda mais devagar por um instante
    // andar com peso: acelera e freia em vez de sair e parar de uma vez; de lado e de costas é um pouco mais lento
    const frente = mv.y * (mv.y < 0 ? 0.8 : 1), lado = mv.x * 0.9;
    const noGelo = mundo.noGelo(jog.pos.x, jog.pos.z);             // lago congelado: demora para pegar velocidade e para parar
    if (noGelo) dica('Lago congelado: o chão escorrega!', 4, 'gelo');
    const acel = Math.min(1, dt * (noGelo ? 2.3 : forca > 0.05 ? 10 : 13));
    jog.vx += ((fx * frente + rx * lado) * v - jog.vx) * acel;
    jog.vz += ((fz * frente + rz * lado) * v - jog.vz) * acel;
    const ax = jog.pos.x, az = jog.pos.z;
    jog.pos.x += jog.vx * dt; jog.pos.z += jog.vz * dt;
    mundo.limitar(jog.pos, 0.45);
    // não atravessa o tanque parado
    const tx = jog.pos.x - tanque.pos.x, tz = jog.pos.z - tanque.pos.z, td = Math.hypot(tx, tz);
    if (td < 2.5 && td > 0.01) { jog.pos.x = tanque.pos.x + tx / td * 2.5; jog.pos.z = tanque.pos.z + tz / td * 2.5; mundo.limitar(jog.pos, 0.45); }
    const andou = Math.hypot(jog.pos.x - ax, jog.pos.z - az);
    if (dt > 0 && andou < Math.hypot(jog.vx, jog.vz) * dt * 0.6) { jog.vx *= 0.7; jog.vz *= 0.7; }   // encostou numa beirada
    jog.andado += andou;
    const passoAntes = Math.floor(jog.passo / Math.PI);
    jog.passo += andou * 3.4;
    if (Math.floor(jog.passo / Math.PI) !== passoAntes) tocar.passo(passoAntes);
    // tiro (com o tiro automático ligado, atira sozinho quando a mira está em cima de um robô)
    const naMira = dados.tiroAuto && jog.municao > 0 && jog.esperaTiro <= 0 ? raio(camera.position, direcaoOlhar(dirTiro, jog.yaw, jog.pitch), 45) : null;
    const auto = !!naMira && !tiroBarrado(naMira.alvo);          // o tiro automático não gasta bala em escudo levantado nem na espada que rebate
    if ((entrada.atirando || auto) && jog.esperaTiro <= 0) {
      if (jog.municao > 0) atirarAK();
      else if (jog.esperaClique <= 0) {
        jog.esperaClique = 0.5; tocar.semMunicao();
        dica('Sem munição! Use o GOLPE ou pegue uma caixa amarela.', 3);
      }
    }
    // câmera: sobe e desce a cada passo, balança de leve para os lados e inclina ao andar de lado
    const ritmo = Math.min(1, Math.hypot(jog.vx, jog.vz) / v);
    const lateral = Math.sin(jog.passo) * 0.028 * ritmo;
    camera.position.set(jog.pos.x + rx * lateral, 1.37 - Math.abs(Math.sin(jog.passo)) * 0.05 * ritmo, jog.pos.z + rz * lateral);
    jog.rolo += ((-(jog.vx * rx + jog.vz * rz) / v) * 0.022 - jog.rolo) * Math.min(1, dt * 8);
    camera.rotation.set(jog.pitch, jog.yaw, jog.rolo);
    sombraJog.visible = true; sombraJog.position.set(jog.pos.x, 0.72, jog.pos.z);
    if (pertoDoTanque() && !mostradas.has('entrar')) dica(T.entrar, 5, 'entrar');
  } else {
    // pilotando: o canhão segue a mira; o tanque vira e anda para o lado em que o joystick aponta
    const t = tanque, vmax = BASE.velocidadeTanque;
    jog.yaw -= gx; jog.pitch = THREE.MathUtils.clamp(jog.pitch - gy, -0.12, 0.32);
    let alvoVel = 0;
    const rumoAntes = t.rumo;
    if (forca > 0.12) {
      const desejado = jog.yaw - Math.atan2(mv.x, mv.y);
      let dif = difAng(desejado, t.rumo);
      // joystick para trás: dá ré em vez de dar a volta inteira
      t.re = t.re ? Math.abs(dif) > 1.8 : Math.abs(dif) > 2.4;
      if (t.re) dif = difAng(desejado + Math.PI, t.rumo);
      t.rumo += limite(dif, BASE.giroTanque * dt);
      const alinhado = Math.max(0, Math.cos(dif));
      alvoVel = (t.re ? -0.6 : 1) * Math.min(1, forca) * vmax * alinhado * alinhado;
    }
    t.vel += (alvoVel - t.vel) * Math.min(1, dt * 2.6);
    // esforço das esteiras: andando ou girando no lugar (é ele que dá o volume do barulho do tanque)
    const girando = dt > 0 ? Math.min(1, Math.abs(difAng(t.rumo, rumoAntes)) / dt / BASE.giroTanque) : 0;
    t.esforco = Math.max(Math.abs(t.vel) / vmax, girando * 0.55);
    const ax = t.pos.x, az = t.pos.z;
    t.pos.x += -Math.sin(t.rumo) * t.vel * dt; t.pos.z += -Math.cos(t.rumo) * t.vel * dt;
    mundo.limitar(t.pos, 2.1);
    const andou = Math.hypot(t.pos.x - ax, t.pos.z - az);
    if (andou < Math.abs(t.vel) * dt * 0.5) {
      if (Math.abs(t.vel) > 3.5 && jog.batida <= 0) { jog.batida = 0.8; tocar.batidaTanque(); jog.tremor = Math.max(jog.tremor, 0.12); }
      t.vel *= 0.6;
    }
    jog.andado += andou;
    jog.pos.set(t.pos.x, 0, t.pos.z);
    t.torre = jog.yaw - t.rumo;
    // o canhão NUNCA atira sozinho, nem com o tiro automático ligado: as balas são poucas e quem decide o disparo é o jogador
    if (entrada.atirando && t.espera <= 0) {
      if (jog.balas > 0) atirarCanhao();
      else if (jog.esperaClique <= 0) { jog.esperaClique = 0.8; tocar.semMunicao(); dica('Sem balas de canhão! Pegue uma caixa laranja ou saia do tanque.', 3); }
    }
    if (Math.abs(t.vel) > 2 && Math.random() < dt * 9) mundo.soltarChama(t.pos.x + Math.sin(t.rumo) * 2.4 + (Math.random() - 0.5) * 2.6, 0.3, t.pos.z + Math.cos(t.rumo) * 2.4, 1.6, 0.9, 'poeira');
    const treme = Math.abs(t.vel) / vmax;
    // visão do comandante, com a cabeça para fora da escotilha: vê o teto da torre e o canhão de verdade
    camera.position.set(t.pos.x + Math.sin(jog.yaw) * 0.8, 2.68 + Math.sin(performance.now() * 0.03) * 0.012 * treme, t.pos.z + Math.cos(jog.yaw) * 0.8);
    camera.rotation.set(jog.pitch, jog.yaw, 0);
    sombraJog.visible = false;
  }
  som.motor(jog.noTanque, jog.noTanque ? (tanque.esforco || 0) : 0);
  if (jog.tremor > 0) {
    jog.tremor -= dt;
    camera.position.x += (Math.random() - 0.5) * jog.tremor * 0.4; camera.position.y += (Math.random() - 0.5) * jog.tremor * 0.4;
  }
  // tanque no mundo
  tanque.g.rotation.y = tanque.rumo;
  tanque.g.userData.torre.rotation.y = tanque.torre;
  {
    const ut = tanque.g.userData;
    tanque.coice = Math.max(0, (tanque.coice || 0) - dt * 3.5);
    ut.cano.rotation.x = jog.noTanque ? jog.pitch : 0;
    ut.cano.position.z = -1.15 + tanque.coice * 0.28;                       // coice do canhão
    const giroRoda = tanque.vel * dt / 0.3;
    if (giroRoda) { for (const r of ut.rodas) r.rotation.x -= giroRoda; ut.esteira.offset.x -= tanque.vel * dt * 1.1; }
  }
  if (tanque.desativado && Math.random() < dt * 6) mundo.soltarChama(tanque.pos.x, 2, tanque.pos.z, 1.8, 1.4, true);

  // caixas de munição: basta passar por cima
  const raioPegar = jog.noTanque ? 3.4 : 1.7;
  const cabeAK = jog.municao < BASE.municaoMaximaAK, cabeCanhao = jog.balas < BASE.balasCanhaoMaximas;
  for (const cx of mundo.caixas) {
    if (!cx.ativa) continue;
    // a caixa só aparece quando dá para pegar: com aquela munição no máximo, ela fica escondida até caber de novo
    const pode = cx.tipo === 'ak' ? cabeAK : cabeCanhao;
    if (cx.g.visible !== pode) cx.g.visible = pode;
    if (!pode || Math.hypot(cx.x - jog.pos.x, cx.z - jog.pos.z) > raioPegar) continue;
    if (cx.tipo === 'ak') { jog.municao = Math.min(BASE.municaoMaximaAK, jog.municao + cx.qtd); aviso('+' + cx.qtd + ' AK-47', 1, true); }
    else { jog.balas = Math.min(BASE.balasCanhaoMaximas, jog.balas + cx.qtd); aviso('+' + cx.qtd + ' balas de canhão', 1.2, true); }
    cx.ativa = false; cx.g.visible = false; tocar.pegar();       // pegou: some e não volta mais nesta tentativa
  }
  for (let i = drops.length - 1; i >= 0; i--) {
    const dp = drops[i]; dp.vida -= dt; dp.g.rotation.y += dt * 3;
    if (dp.g.visible !== cabeAK) dp.g.visible = cabeAK;
    if (cabeAK && Math.hypot(dp.g.position.x - jog.pos.x, dp.g.position.z - jog.pos.z) < raioPegar) {
      jog.municao = Math.min(BASE.municaoMaximaAK, jog.municao + MUN.drop); aviso('+' + MUN.drop + ' AK-47', 1, true); tocar.pegar(); dp.vida = 0;
    }
    if (dp.vida <= 0) { cena.remove(dp.g); dp.g.geometry.dispose(); drops.splice(i, 1); }
  }
  // checkpoints
  if (!jog.chefeCp) for (let i = jog.cp + 1; i < D.checkpoints.length; i++) {
    const cp = D.checkpoints[i];
    if (Math.hypot(cp.x - jog.pos.x, cp.z - jog.pos.z) < 7) { jog.cp = i; atualizarMarcos(); aviso('Checkpoint! Jogo salvo.', 1.4, true); tocar.checkpoint(); salvarPartida(); }
  }
}

function atualizarVM(dt) {
  const noT = jog.noTanque;
  ak.visible = !noT;
  jog.recuo = Math.max(0, jog.recuo - dt * 9);
  const ritmo = Math.min(1, Math.hypot(jog.vx, jog.vz) / BASE.velocidadeJogador);
  const bob = -Math.abs(Math.sin(jog.passo)) * 0.012 * ritmo + Math.sin(performance.now() * 0.0018) * 0.002;   // passo + respiração
  const bobX = Math.sin(jog.passo) * 0.007 * ritmo;
  for (const c of capsulas) if (c.vida > 0) {
    c.vida -= dt; c.v.y -= 6 * dt; c.o.position.addScaledVector(c.v, dt); c.o.rotation.x += dt * 20; c.o.rotation.z += dt * 13;
    if (c.vida <= 0) c.o.visible = false;
  }
  if (!noT) {
    jog.golpeAnim = Math.max(0, jog.golpeAnim - dt);
    // golpe: a arma desce para a direita, a mão esquerda solta o guarda-mão e o punho vai à frente
    const k = jog.golpeAnim > 0 ? 1 - jog.golpeAnim / 0.3 : 0;
    const desvia = jog.golpeAnim > 0 ? Math.min(1, Math.sin(k * Math.PI) * 1.6) : 0;
    const soco = jog.golpeAnim > 0 ? Math.sin(Math.min(1, k * 1.25) * Math.PI) : 0;
    ak.position.set(VM.x + bobX + desvia * 0.14, VM.y + bob - desvia * 0.18, VM.z + jog.recuo * 0.03);
    ak.rotation.set(VM.rx + jog.recuo * 0.06 - desvia * 0.35, VM.ry + desvia * 0.25, VM.rz - desvia * 0.45 - jog.rolo * 1.5);
    maos.e.visible = desvia < 0.35;
    punho.visible = !maos.e.visible;
    punho.position.set(-0.2 + soco * 0.14, -0.26 + soco * 0.12, -0.3 - soco * 0.3);
    punho.rotation.set(0.2 - soco * 0.2, -0.2 + soco * 0.2, 0);
    // balanço: a arma fica um pouco para trás quando a mira gira
    jog.balX *= Math.max(0, 1 - dt * 7); jog.balY *= Math.max(0, 1 - dt * 7);
    armaVM.rotation.set(jog.balY, jog.balX, 0);
    armaVM.position.set(0, 0, 0);
    const cl = ak.userData.clarao;
    cl.visible = jog.recuo > 0.65; cl.rotation.z = Math.random() * 6;
  } else {
    punho.visible = false;
    armaVM.rotation.set(0, 0, 0);
  }
}

// ---------------------------------------------------------------- HUD
const hudCache = {};
function hudSet(id, valor, fn) { if (hudCache[id] === valor) return; hudCache[id] = valor; fn(valor); }
function atualizarHUD(dt) {
  hudSet('vidas', jog.vidas, v => {
    $('hudVidas').innerHTML = Array.from({ length: BASE.vidasPorFase }, (_, i) => `<span class="vida${i < v ? '' : ' perdida'}"></span>`).join('');
  });
  hudSet('en', Math.ceil(jog.energia) + '/' + jog.energiaMax, () => {
    $('barraEnergia').firstElementChild.style.width = (jog.energia / jog.energiaMax * 100) + '%';
    $('txtEnergia').textContent = Math.ceil(jog.energia) + '/' + jog.energiaMax;
  });
  hudSet('tq', Math.ceil(tanque.resist) + '/' + tanque.max + tanque.desativado, () => {
    $('barraTanque').firstElementChild.style.width = (tanque.resist / tanque.max * 100) + '%';
    $('txtTanque').textContent = Math.ceil(tanque.resist) + '/' + tanque.max;
    $('linhaTanque').classList.toggle('desativado', tanque.desativado);
  });
  hudSet('ak', jog.municao, v => { $('txtAK').textContent = v; $('munAK').classList.toggle('zerado', v <= 0); $('btGolpe').classList.toggle('pulsar', v <= 0); });
  hudSet('can', jog.balas, v => { $('txtCanhao').textContent = v; $('munCanhao').classList.toggle('zerado', v <= 0); });
  hudSet('noT', jog.noTanque, v => {
    $('munAK').classList.toggle('ativo', !v); $('munCanhao').classList.toggle('ativo', v);
    $('mira').classList.toggle('tanque', v);
  });
  hudSet('rec', jog.noTanque && tanque.espera > 0, v => $('mira').classList.toggle('recarregando', v));
  hudSet('pts', placar.pontos, v => { $('txtPontos').textContent = milhar(v); });
  hudSet('tmp', Math.floor(placar.tempo), v => { $('txtTempo').textContent = relogio(v); });
  const mostrarBt = jog.noTanque || pertoDoTanque();
  const txtBt = jog.noTanque ? 'SAIR' : 'ENTRAR';
  hudSet('bt', mostrarBt + txtBt, () => { $('btTanque').classList.toggle('oculto', !mostrarBt); $('btTanque').textContent = txtBt; });
  if (dicaT > 0 && dicaT < 90) { dicaT -= dt; if (dicaT <= 0) esconderDica(); }
  if (avisoT > 0) { avisoT -= dt; if (avisoT <= 0) $('aviso').classList.add('oculto'); }
  if (danoT > 0) { danoT -= dt; if (danoT <= 0) $('danoTela').style.opacity = '0'; }
  if (acertoT > 0) { acertoT -= dt; if (acertoT <= 0) $('mira').classList.remove('acerto'); }
  const prot = jog.protecao > 0 && Math.sin(performance.now() * 0.02) > 0;
  hudSet('prot', prot, v => { $('painelEsq').style.outline = v ? '2px solid #37e8ff' : 'none'; });
}

// ---------------------------------------------------------------- vitória e melhoria
function vitoria() {
  estado = 'vitoria'; entrada.ativo = false; soltarTudo();
  dados.partida = null; salvar.gravar(dados);          // fase vencida: não há mais partida em andamento
  tocar.vitoria();
  aviso(fase.mensagemFinal || 'VITÓRIA!', fase.mensagemFinal ? 6 : 3);
  $('chefe').classList.add('oculto');
  // confete
  for (let i = 0; i < 4; i++) agendar(i * 0.4, () => soltarFaiscas(tmpV.set(camera.position.x - Math.sin(jog.yaw) * 5, 4, camera.position.z - Math.cos(jog.yaw) * 5), 12, [0xff5a5a, 0x5aff7a, 0x5ab4ff, 0xffe14a][i], 8, 0.35));
  agendar(fase.mensagemFinal ? 6 : 3, abrirPontos);
}
// Resultado da fase: de onde vieram os pontos, o total, as estrelas e o recorde do jogador nesta fase.
function contaDaFase() {
  const pontaria = placar.tiros > 0 ? Math.round(Math.min(1, placar.acertos / placar.tiros) * 100) : 0;
  const linhas = [
    ['Inimigos que você derrubou', String(placar.robos), placar.pontos],
    ['Chefe vencido', fase.chefe, PONTOS.chefe + PONTOS.chefePorFase * (numFase - 1)],
    ['Vidas que sobraram', jog.vidas + ' de ' + BASE.vidasPorFase, jog.vidas * PONTOS.vida],
    ['Munição bem usada', pontaria + '% dos ' + placar.tiros + ' tiros no alvo', pontosDaPontaria(placar.tiros, placar.acertos)],
    ['Tempo', relogio(placar.tempo), pontosDoTempo(placar.tempo, fase.tempoAlvo || 420)],
  ];
  const total = linhas.reduce((t, l) => t + l[2], 0);
  return { linhas, total, estrelas: estrelasDe(fase, total) };
}
function abrirPontos() {
  if (document.pointerLockElement) document.exitPointerLock();
  const r = contaDaFase(), ant = (dados.recordes || {})[numFase], novo = !ant || r.total > ant.pontos;
  if (dados.atual) {
    if (novo) { const rec = Object.assign({}, dados.recordes); rec[numFase] = { pontos: r.total, tempo: Math.round(placar.tempo), estrelas: r.estrelas }; dados.recordes = rec; }
    dados.desbloqueada = Math.max(dados.desbloqueada, Math.min(10, numFase + 1));      // a próxima fase já fica liberada
    salvar.gravar(dados);
  }
  $('ptsTitulo').textContent = `Fase ${numFase} vencida!`;
  $('ptsEstrelas').textContent = '★'.repeat(r.estrelas) + '☆'.repeat(3 - r.estrelas);
  const tb = $('ptsLinhas'); tb.innerHTML = '';
  for (const [nome, detalhe, pts] of r.linhas) {
    const tr = document.createElement('tr');
    for (const [txt, cls] of [[nome, 'a'], [detalhe, 'b'], ['+' + milhar(pts), 'c']]) { const td = document.createElement('td'); td.textContent = txt; td.className = cls; tr.appendChild(td); }
    tb.appendChild(tr);
  }
  $('ptsTotal').textContent = milhar(r.total) + ' pontos';
  $('ptsRecorde').textContent = novo
    ? (ant ? `Novo recorde! O anterior era ${milhar(ant.pontos)}.` : 'Primeiro recorde desta fase!')
    : `Seu recorde nesta fase é ${milhar(ant.pontos)}. Faltaram ${milhar(ant.pontos - r.total)} pontos.`;
  $('ptsRecorde').classList.toggle('novo', novo);
  if (novo) tocar.recorde(); else tocar.pegar();
  estado = 'tela';
  mostrarTela('telaPontos');
  $('ptsRanking').textContent = navigator.onLine ? '' : 'Sem internet: seus pontos vão para o ranking quando a conexão voltar.';
  textoRankingNaTelaDePontos(); sincronizarRanking(true);
}
$('btPtsSeguir').onclick = () => { tocar.clique(); abrirMelhoria(); };
function abrirMelhoria() {
  if (document.pointerLockElement) document.exitPointerLock();
  // conta as melhorias das OUTRAS fases: a desta fase está sendo escolhida agora (repetir a fase troca a escolha)
  const c = { energia: 0, dano: 0, tanque: 0 };
  for (const k in dados.melhorias) if (+k !== numFase && c[dados.melhorias[k]] !== undefined) c[dados.melhorias[k]]++;
  const en = BASE.energiaJogador + c.energia * BASE.energiaPorMelhoria, dn = BASE.danoAK + c.dano * BASE.danoAKPorMelhoria, tq = BASE.resistenciaTanque + c.tanque * BASE.resistenciaPorMelhoria;
  const tirosRobo = d => Math.ceil(30 / d);
  const efeito = {
    energia: [`Energia: ${en} → ${en + BASE.energiaPorMelhoria}`, 'Você aguenta mais golpes antes de perder uma vida.'],
    dano: [`Dano do tiro: ${dn} → ${dn + BASE.danoAKPorMelhoria}`, tirosRobo(dn + BASE.danoAKPorMelhoria) < tirosRobo(dn)
      ? `Robô pequeno cai com ${tirosRobo(dn + BASE.danoAKPorMelhoria)} tiro${tirosRobo(dn + BASE.danoAKPorMelhoria) > 1 ? 's' : ''} em vez de ${tirosRobo(dn)}. Gasta menos munição.` : 'O chefe cai mais rápido e você gasta menos munição.'],
    tanque: [`Tanque: ${tq} → ${tq + BASE.resistenciaPorMelhoria}`, 'O tanque aguenta mais ataques antes de quebrar.'],
  };
  const box = $('cartasMelhoria'); box.innerHTML = '';
  for (const m of MELHORIAS) {
    const b = document.createElement('button'); b.className = 'carta';
    b.innerHTML = `<span class="ic">${m.icone}</span><span class="t">${m.titulo}</span><span class="x forte">${efeito[m.id][0]}</span><span class="x">${efeito[m.id][1]}</span><span class="q">você já tem ×${c[m.id]}</span>`;
    b.onclick = () => escolherMelhoria(m.id);
    box.appendChild(b);
  }
  estado = 'tela';
  mostrarTela('telaMelhoria');
}
function escolherMelhoria(id) {
  tocar.pegar();
  dados.melhorias[numFase] = id;
  dados.desbloqueada = Math.max(dados.desbloqueada, Math.min(10, numFase + 1));
  salvar.gravar(dados);
  const prox = FASES[numFase], esta = numFase;
  const repetir = () => comecarFase(esta), escolher = () => abrirFases();
  if (!prox) {
    $('proxTitulo').textContent = 'Parabéns, Theo! Você salvou a floresta!';
    $('proxTexto').textContent = 'Você venceu as dez fases.';
    $('btProxJogar').textContent = 'Jogar a fase 1 de novo'; $('btProxJogar').onclick = () => comecarFase(1);
    $('btProxRepetir').textContent = 'Escolher outra fase'; $('btProxRepetir').onclick = escolher;
  } else if (prox.implementada) {
    $('proxTitulo').textContent = `Fase ${prox.numero}: ${prox.chefe}`;
    $('proxTexto').textContent = `${prox.lugar ? prox.lugar + '. ' : ''}${prox.resumo} A melhoria escolhida já vale nela.`;
    $('btProxJogar').textContent = 'Começar a fase ' + prox.numero; $('btProxJogar').onclick = () => comecarFase(prox.numero);
    $('btProxRepetir').textContent = `Repetir a fase ${esta} para fazer mais pontos`; $('btProxRepetir').onclick = repetir;
  } else {
    $('proxTitulo').textContent = `Fase ${prox.numero}: ${prox.chefe}`;
    $('proxTexto').textContent = 'Esta fase ainda está em construção. A melhoria ficou guardada. Enquanto isso, repita as fases prontas: quem termina mais rápido e erra menos tiros faz mais pontos.';
    $('btProxJogar').textContent = `Repetir a fase ${esta} para fazer mais pontos`; $('btProxJogar').onclick = repetir;
    $('btProxRepetir').textContent = 'Escolher outra fase'; $('btProxRepetir').onclick = escolher;
  }
  mostrarTela('telaProxima');
}

// ---------------------------------------------------------------- laço
let ultimo = performance.now(), quadroN = 0, medT = 0, medN = 0;
const passoSombra = movel ? 3 : 1;
function atualizar(dt) {
  for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers[i].fn; timers.splice(i, 1); f(); } }
  if (estado === 'jogando') { if (chefe.estado !== 'derrotado') placar.tempo += dt; atualizarJogador(dt); atualizarTutorial(dt); }
  if (estado === 'tela' || estado === 'menu' || estado === 'pausado') return;
  atualizarAliado(dt);
  atualizarDrones(dt);
  atualizarChefe(dt);
  if (chefe.ativo && chefe.estado !== 'derrotado' && chefe.estado !== 'entrada') { mundo.desviar(chefe.pos, RAIO_CHEFE[fase.chefeTipo] || 0.95, chefe.pos.y); chefe.g.position.x = chefe.pos.x; chefe.g.position.z = chefe.pos.z; }
  atualizarOndasSom(dt);
  atualizarFio(dt);
  atualizarProjeteis(dt);
  atualizarTirosInimigos(dt);
  atualizarBolasNeve(dt); atualizarEstalactites(dt); atualizarTelaFase6(dt);
  mundo.atualizar(dt, jog.pos, camera.position);
  { const nt = mundo.noTunel(camera.position.x, camera.position.z); if (nt !== tunelAgora) { tunelAgora = nt; document.body.classList.toggle('noTunel', nt); } }
  if (clima) clima.atualizar(dt, camera.position, ((jog.noTanque ? tanque.pos.z : jog.pos.z) - D.inicio.z) / (D.entradaArena.z - D.inicio.z), mundo);
  for (const t of tracos) if (t.vida > 0) { t.vida -= dt; t.l.material.opacity = t.vida / 0.07 * 0.9; if (t.vida <= 0) t.l.visible = false; }
  for (const f of faiscas) if (f.vida > 0) {
    f.vida -= dt; f.v.y -= 9 * dt; f.s.position.addScaledVector(f.v, dt); f.s.scale.setScalar(f.tam * Math.max(0.2, f.vida * 2));
    if (f.vida <= 0) f.s.visible = false;
  }
  for (let i = explosoes.length - 1; i >= 0; i--) {
    const e = explosoes[i]; e.t += dt; const k = e.t / 0.4;
    e.m.scale.setScalar(e.raio * (0.3 + k)); e.m.material.opacity = 0.8 * (1 - k);
    if (k >= 1) { cena.remove(e.m); e.m.material.dispose(); explosoes.splice(i, 1); }
  }
  atualizarVM(dt);
  atualizarHUD(dt);
}

function quadro(t) {
  requestAnimationFrame(quadro);
  const dt = Math.min(0.05, (t - ultimo) / 1000); ultimo = t;
  quadroN++;
  if (estado === 'menu') {
    // fundo do menu: câmera passeando devagar pela floresta
    const a = t * 0.00005;
    camera.position.set(Math.sin(a) * 3, 3.2, 6 - (a * 40 % 30));
    camera.rotation.set(-0.08, Math.sin(a * 3) * 0.3, 0);
    mundo && mundo.atualizar(dt, { x: 0, z: 999 }, camera.position);
    sombraJog.visible = false;
  } else atualizar(dt);
  const ativo = estado === 'jogando' || estado === 'morto' || estado === 'vitoria';
  if (!ativo && quadroN % 3) return;      // parado: desenha menos para poupar bateria
  if (flashT > 0) { flashT -= dt; if (flashT <= 0) luzFlash.intensity = 0; }
  if (sombrasLigadas && quadroN % passoSombra === 0) { posicionarSol(); sol.shadow.needsUpdate = true; }
  for (const b of blobs) {
    b.m.visible = !sombrasLigadas && b.alvo.visible;
    if (b.m.visible) { b.m.position.set(b.alvo.position.x, 0.05, b.alvo.position.z); b.m.scale.setScalar(b.r * Math.max(0.5, 1 - b.alvo.position.y * 0.08)); }
  }
  renderer.clear();
  renderer.render(cena, camera);
  if (ativo) { renderer.clearDepth(); renderer.render(cenaVM, camVM); }
  // qualidade automática: se o aparelho não aguentar, baixa a resolução
  if (estado === 'jogando') {
    medT += dt; medN++;
    if (medT > 2.5) {
      const fps = medN / medT; medT = 0; medN = 0;
      // no automático: primeiro baixa a resolução, depois desliga as sombras, depois baixa mais um pouco
      if (fps < 42 && dados.graficos === 'auto') {
        if (razaoPixel > 1.05) { razaoPixel = Math.max(1, razaoPixel - 0.3); renderer.setPixelRatio(razaoPixel); redimensionar(); }
        else if (sombrasLigadas) ligarSombras(false);
        else if (razaoPixel > 0.75) { razaoPixel = Math.max(0.75, razaoPixel - 0.15); renderer.setPixelRatio(razaoPixel); redimensionar(); }
        dados.base.auto = { pixel: razaoPixel, sombras: sombrasLigadas }; salvar.gravar(dados);     // da próxima vez já começa assim
      }
      window.__cmFps = Math.round(fps);
    }
  }
}

// ---------------------------------------------------------------- início
montarControles({
  canvas, zonaJoy: $('zonaJoy'), zonaOlhar: $('zonaOlhar'), base: $('base'), pino: $('pino'),
  btAtirar: $('btAtirar'), btAtirarE: $('btAtirarE'), btGolpe: $('btGolpe'), btTanque: $('btTanque'), btPausa: $('btPausa'),
});
aplicarNivel(nivelDe(dados.graficos));
if (dados.graficos === 'auto' && dados.base.auto) {           // ajuste que o automático já tinha achado para este aparelho
  razaoPixel = Math.min(razaoPixel, dados.base.auto.pixel || razaoPixel); renderer.setPixelRatio(razaoPixel);
  if (!dados.base.auto.sombras) ligarSombras(false);
}
redimensionar();
montarFase(1);
irParaMenu(!sessaoEscolhida());
requestAnimationFrame(quadro);

// instalação como app e atualização automática (no meio da partida, a atualização espera a volta ao menu)
instalar.iniciar({ movel, podeRecarregar: () => estado === 'menu' || estado === 'carregando' });

// ganchos para teste automático (não interferem no jogo)
window.__cm = {
  get estalactites() { return estalactites; }, get bolasNeve() { return bolasNeve; },
  get drops() { return drops.map(d => ({ x: d.g.position.x, z: d.g.position.z })); },
  get estado() { return estado; }, jog, entrada,
  get tanque() { return tanque; }, get aliado() { return aliado; }, get chefe() { return chefe; }, get clima() { return clima; }, irParaMenu,
  get drones() { return drones; }, get mundo() { return mundo; }, get dados() { return dados; },
  get placar() { return placar; }, VM, camVM, ak, cenaVM, sincronizarRanking, desenharRanking, listaDoRanking, get tirosInimigos() { return tirosInimigos; }, get ondasSom() { return ondasSom; }, get fio() { return fio; }, get fila() { return fila; }, get mun() { return MUN; }, get fase() { return fase; }, contaDaFase, causarDano,
  comecarFase, pausar, retomar, danoJogador, renderer, camera, cena, sol, aplicarNivel, criarInimigo,
  // teste automático: anda o jogo "seg" segundos de uma vez, sem depender da tela estar visível
  avancar(seg, passo = 1 / 60) {
    const n = Math.round(seg / passo);
    for (let i = 0; i < n && estado !== 'menu' && estado !== 'pausado' && estado !== 'tela'; i++) atualizar(passo);
    posicionarSol(); sol.shadow.needsUpdate = true; renderer.clear(); renderer.render(cena, camera); renderer.clearDepth(); renderer.render(cenaVM, camVM);
    return estado;
  },
  get nivel() { return nivel; }, get sombras() { return sombrasLigadas; }, get pixel() { return razaoPixel; },
};
