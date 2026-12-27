// Modelos próprios feitos com formas geométricas arredondadas (nada baixado da internet).
import * as THREE from 'three';
import { tex } from './texturas.js';
import { pintar } from './pintura.js';

const cacheMat = new Map();
export function mat(cor, opc = {}) {
  const chave = cor + JSON.stringify(opc);
  if (cacheMat.has(chave)) return cacheMat.get(chave);
  let m;
  if (opc.brilho) {
    m = new THREE.MeshBasicMaterial({ color: cor, transparent: !!opc.transparente, opacity: opc.opacidade ?? 1, depthWrite: !opc.transparente, blending: opc.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending, side: opc.dupla ? THREE.DoubleSide : THREE.FrontSide, fog: opc.fog ?? true });
  } else {
    // metal de verdade: riscos de uso, mais reflexo do céu
    const metalico = (opc.metal ?? 0.3) >= 0.45;
    // estilo da capa: aço cinza pintado, com chapas, rebites e desgaste. Cor escura clareia para o desenho aparecer.
    const c = new THREE.Color(cor), h = c.getHSL({}, THREE.SRGBColorSpace), aviso = metalico && h.h > 0.08 && h.h < 0.17 && h.s > 0.5 && h.l > 0.3;
    if (metalico && h.l < 0.36) c.setHSL(h.s < 0.3 ? 0.09 : h.h, h.s < 0.3 ? 0.05 : h.s, 0.135 + h.l * 0.82, THREE.SRGBColorSpace);
    else if (h.l < 0.14 && !opc.emissivo) c.setHSL(h.h, h.s * 0.6, 0.05 + h.l, THREE.SRGBColorSpace);
    m = new THREE.MeshStandardMaterial({
      color: aviso ? 0xffffff : c, roughness: metalico ? Math.max(0.42, opc.rugosidade ?? 0.5) : opc.rugosidade ?? 0.5, metalness: metalico ? (h.l > 0.6 ? 0.7 : 0.38) : Math.min(0.2, opc.metal ?? 0.2),
      flatShading: !!opc.facetado, emissive: opc.emissivo ?? 0x000000, emissiveIntensity: opc.emissivoForca ?? 1,
    });
    pintar(m, aviso ? 'amarelo' : (opc.metal ?? 0.3) < 0.1 ? null : metalico && h.l < 0.6 ? 'chapas' : 'liso', aviso ? 0.7 : metalico ? 0.95 : 0.8, metalico ? 1.2 : 0.7);
  }
  cacheMat.set(chave, m);
  return m;
}

// Caixa de cantos arredondados (normais suaves nas bordas).
const cacheGeo = new Map();
export function caixaRedonda(l, a, p, r, seg = 3) {
  const chave = [l, a, p, r, seg].join(',');
  if (cacheGeo.has(chave)) return cacheGeo.get(chave);
  const g = new THREE.BoxGeometry(l, a, p, seg * 2, seg * 2, seg * 2);
  const pos = g.attributes.position, nor = g.attributes.normal;
  const hx = l / 2 - r, hy = a / 2 - r, hz = p / 2 - r;
  const v = new THREE.Vector3(), inn = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    inn.set(THREE.MathUtils.clamp(v.x, -hx, hx), THREE.MathUtils.clamp(v.y, -hy, hy), THREE.MathUtils.clamp(v.z, -hz, hz));
    d.subVectors(v, inn);
    if (d.lengthSq() > 1e-8) {
      d.normalize();
      pos.setXYZ(i, inn.x + d.x * r, inn.y + d.y * r, inn.z + d.z * r);
      nor.setXYZ(i, d.x, d.y, d.z);
    }
  }
  g.computeBoundingSphere();
  cacheGeo.set(chave, g);
  return g;
}

function malha(geo, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; }
const cap = (r, c, s = 6) => new THREE.CapsuleGeometry(r, c, 3, s);
const cil = (r1, r2, h, s = 12) => new THREE.CylinderGeometry(r1, r2, h, s);
const esf = (r, s = 12) => new THREE.SphereGeometry(r, s, Math.max(6, s * 0.75 | 0));

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// junta peças do mesmo material numa malha só (menos trabalho para o celular)
export function unir(malhas, m) {
  const pos = [], nor = [], uv = [], v = new THREE.Vector3(), mn = new THREE.Matrix3();
  for (const o of malhas) {
    o.updateMatrix(); mn.getNormalMatrix(o.matrix);
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrix); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(mn).normalize(); nor.push(v.x, v.y, v.z); uv.push(0, 0); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeBoundingSphere();
  return new THREE.Mesh(g, m);
}
// mão de robô meio fechada, com dedos de aço articulados. O pulso fica em cima (y = 0) e a palma olha para a frente.
export function maoRobo(tam, lado, m, mJunta) {
  const p = [malha(caixaRedonda(0.62, 0.56, 0.34, 0.09, 2), m, 0, -0.34, 0)], j = [malha(cil(0.2, 0.22, 0.16, 12), m, 0, -0.04, 0)];
  const dedo = (x, y, z, giroZ, comp) => {
    let a = V(x, y, z), ang = 0.15;
    for (let k = 0; k < 3; k++) {
      const L = comp * (1 - k * 0.16), b = V(a.x + Math.sin(giroZ) * L, a.y - Math.cos(ang) * L, a.z - Math.sin(ang) * L);
      const f = malha(caixaRedonda(0.135 - k * 0.012, L * 0.98, 0.15 - k * 0.012, 0.03, 1), m, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); f.rotation.set(ang, 0, giroZ); p.push(f);
      j.push(malha(esf(0.078 - k * 0.006, 8), m, a.x, a.y, a.z)); a = b; ang += 0.62;
    }
  };
  for (let i = 0; i < 4; i++) dedo(-0.235 + i * 0.157, -0.62, 0, 0, 0.23);
  dedo(-0.36 * lado, -0.28, -0.04, -0.55 * lado, 0.22);
  const g = new THREE.Group(); g.add(unir(p, m), unir(j, mJunta)); g.scale.setScalar(tam); return g;
}
// placas de detalhe no padrão da capa: parafusos nos cantos, respiro redondo com grade e botão lateral com aro amarelo
export function parafusos(pts, r, m) { return unir(pts.map(p => malha(esf(r, 7), m, ...p)), m); }
export function respiro(r, m, mEsc) { const g = new THREE.Group(), a = malha(cil(r, r * 1.08, r * 0.35, 16), m); a.rotation.x = Math.PI / 2; g.add(a, unir([-0.5, 0, 0.5].map(y => malha(new THREE.BoxGeometry(r * 1.4 * (y ? 0.8 : 1), r * 0.17, r * 0.12), mEsc, 0, y * r, -r * 0.2)), mEsc)); return g; }
export function botaoLado(r, lado, m, mAro) { const g = new THREE.Group(), a = malha(cil(r, r * 1.1, r * 0.8, 16), m), b = malha(new THREE.TorusGeometry(r * 0.82, r * 0.17, 8, 20), mAro, 0, r * 0.42, 0), c = malha(cil(r * 0.5, r * 0.55, r * 0.35, 12), m, 0, r * 0.5, 0); b.rotation.x = Math.PI / 2; g.add(a, b, c); g.rotation.z = -Math.PI / 2 * lado; return g; }
export const mAmareloAviso = () => mat(0xc79a1e, { metal: 0.5, rugosidade: 0.55 });

export const CORES = {
  metal: 0x2a2e35, metalClaro: 0x4a505a, terno: 0x23262c, ciano: 0x37e8ff, vermelho: 0xff3b3b,
  roxo: 0xb45cff, laranja: 0xff9a2a, oliva: 0x55613a, olivaEscuro: 0x3a4328, esteira: 0x1d1f22, madeira: 0x8a5a2b,
};

// ---------------- Cameraman aliado: corpo em proporção de gente (terno, camisa, gravata, sapato) e cabeça de
// câmera de segurança (carcaça, quebra-sol, lente de vidro, cabo). Modelo próprio, feito de formas simples.
export function criarCameraman(corLuz = CORES.ciano, corCorpo = CORES.terno) {
  const g = new THREE.Group(), f = new THREE.Group(); f.scale.setScalar(0.84); g.add(f);
  // a trama da textura é quase preta: a cor entra bem acima de 1 para o terno ficar grafite, com volume, e não uma silhueta
  const mTerno = new THREE.MeshStandardMaterial({ color: new THREE.Color(corCorpo).multiplyScalar(50), map: tex.tecido(), metalness: 0, roughness: 0.85 });
  const mLapela = new THREE.MeshStandardMaterial({ color: new THREE.Color(corCorpo).multiplyScalar(34), map: tex.tecido(), metalness: 0, roughness: 0.5 });
  const mCamisa = new THREE.MeshStandardMaterial({ color: 0xe6e9ee, roughness: 0.8, metalness: 0 });
  const mGravata = new THREE.MeshStandardMaterial({ color: 0x8e1b1b, roughness: 0.6, metalness: 0 });
  const mCouro = new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.32, metalness: 0.1 });
  const mBorracha = new THREE.MeshStandardMaterial({ color: 0x0e0f10, roughness: 0.8, metalness: 0 });
  const mAco = mat(0x3a3f48, { metal: 0.6, rugosidade: 0.4 });
  const mCarcaca = mat(0x6e747d, { metal: 0.35, rugosidade: 0.45 });      // carcaça pintada, cinza-chumbo
  const mClaro = mat(0xaab0b8, { metal: 0.7, rugosidade: 0.35 });
  const mVidro = new THREE.MeshStandardMaterial({ color: 0x06090d, roughness: 0.05, metalness: 0.9 });
  const mLuz = mat(corLuz, { brilho: true });
  const deitado = o => { o.rotation.x = Math.PI / 2; return o; };

  // pernas: coxa presa no quadril e canela presa no joelho (as duas dobram ao andar)
  const perna = lado => {
    const q = new THREE.Group(); q.position.set(0.108 * lado, 0.93, 0);
    q.add(coneEntre(V(0, 0.03, 0), V(0, -0.43, 0), 0.106, 0.082, mTerno, 12, 0.95));
    const j = new THREE.Group(); j.position.set(0, -0.43, 0); q.add(j);
    j.add(malha(esf(0.082, 10), mTerno));
    j.add(coneEntre(V(0, 0, 0), V(0, -0.41, 0), 0.08, 0.066, mTerno, 12, 0.95));
    j.add(malha(caixaRedonda(0.115, 0.08, 0.28, 0.037), mCouro, 0, -0.452, -0.055));      // sapato
    j.add(malha(caixaRedonda(0.1, 0.03, 0.09, 0.012), mBorracha, 0, -0.485, 0.045));         // salto
    f.add(q);
    return { q, j };
  };
  const pe = perna(-1), pd = perna(1);

  // quadril e paletó (torneado e achatado: ombro largo, cintura mais fina, barra cobrindo o quadril)
  f.add(malha(caixaRedonda(0.36, 0.2, 0.22, 0.07), mTerno, 0, 0.95, 0));
  const perfilT = [[0.205, 0.85], [0.212, 0.95], [0.192, 1.08], [0.214, 1.24], [0.236, 1.36], [0.224, 1.44], [0.14, 1.495], [0.06, 1.51], [0, 1.51]].map(([r, y]) => new THREE.Vector2(r, y));
  const tronco = new THREE.Mesh(new THREE.LatheGeometry(perfilT, 22), mTerno); tronco.scale.z = 0.62; f.add(tronco);
  // camisa, lapelas, gravata, colarinho e botões
  const peitilho = malha(esf(1, 14), mCamisa, 0, 1.365, -0.118); peitilho.scale.set(0.08, 0.15, 0.03); f.add(peitilho);
  for (const lado of [-1, 1]) {
    const lapela = malha(caixaRedonda(0.078, 0.27, 0.018, 0.008, 2), mLapela, 0.068 * lado, 1.325, -0.146); lapela.rotation.set(-0.06, 0, -0.3 * lado); f.add(lapela);
  }
  f.add(malha(caixaRedonda(0.046, 0.04, 0.03, 0.012, 2), mGravata, 0, 1.462, -0.136));
  const gravata = malha(caixaRedonda(0.05, 0.2, 0.012, 0.005, 2), mGravata, 0, 1.35, -0.153); gravata.rotation.x = -0.05; f.add(gravata);
  f.add(malha(cil(0.07, 0.076, 0.05, 14), mCamisa, 0, 1.512, 0));
  f.add(malha(esf(0.012, 8), mCouro, 0, 1.15, -0.127), malha(esf(0.012, 8), mCouro, 0, 1.07, -0.121));
  f.add(malha(caixaRedonda(0.07, 0.012, 0.012, 0.004, 1), mCamisa, 0.125, 1.33, -0.139));                 // lenço no bolso

  // pescoço: haste e junta de esfera do suporte da câmera
  f.add(malha(cil(0.03, 0.036, 0.09, 10), mAco, 0, 1.565, 0));
  f.add(malha(esf(0.048, 12), mClaro, 0, 1.625, 0));

  // cabeça: câmera de segurança
  const cabeca = new THREE.Group(); cabeca.position.set(0, 1.625, 0); cabeca.scale.setScalar(1.2);
  cabeca.add(malha(caixaRedonda(0.07, 0.08, 0.12, 0.015, 2), mAco, 0, 0.065, 0));                       // suporte
  cabeca.add(malha(caixaRedonda(0.2, 0.185, 0.44, 0.04, 3), mCarcaca, 0, 0.19, -0.04));                  // carcaça
  cabeca.add(malha(caixaRedonda(0.236, 0.022, 0.52, 0.01, 2), mClaro, 0, 0.297, -0.085));                // quebra-sol
  cabeca.add(malha(caixaRedonda(0.17, 0.155, 0.014, 0.02, 2), mCouro, 0, 0.19, -0.262));                 // frente preta
  cabeca.add(deitado(malha(cil(0.064, 0.07, 0.05, 20), mAco, 0, 0.19, -0.288)));                         // aro da lente
  cabeca.add(deitado(malha(cil(0.05, 0.05, 0.012, 20), mVidro, 0, 0.19, -0.313)));                       // vidro
  cabeca.add(malha(new THREE.TorusGeometry(0.057, 0.007, 8, 24), mLuz, 0, 0.19, -0.314));                // anel de luz
  cabeca.add(malha(esf(0.012, 8), mat(CORES.vermelho, { brilho: true }), 0.064, 0.248, -0.27));          // luz de gravando
  for (const lado of [-1, 1]) for (const z of [-0.2, 0.12]) { const p = malha(cil(0.012, 0.012, 0.008, 8), mClaro, 0.101 * lado, 0.19, z); p.rotation.z = Math.PI / 2; cabeca.add(p); }
  cabeca.add(deitado(malha(cil(0.03, 0.034, 0.04, 12), mAco, 0, 0.17, 0.195)));                          // saída do cabo
  const curva = new THREE.CatmullRomCurve3([V(0, 0.17, 0.2), V(0, 0.12, 0.275), V(0, 0.0, 0.25), V(0, -0.1, 0.14), V(0, -0.13, 0.07)]);
  cabeca.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 14, 0.012, 6), mBorracha));                    // cabo até a gola
  f.add(cabeca);

  g.userData = { pernaE: pe.q, pernaD: pd.q, joelhoE: pe.j, joelhoD: pd.j, cabeca, fig: f, mat: { terno: mTerno, camisa: mCamisa } };
  return g;
}

// Braços dobrados no cotovelo segurando uma arma com as duas mãos (aliado).
// Cada braço vai do ombro até o ponto de pegada; o cotovelo é calculado para o braço nunca atravessar
// o corpo nem a arma. Punho branco da camisa e luva cor de areia do lado de fora da peça, para se destacar.
function bracoAte(g, ombro, mao, a, b, polo, M) {
  const dir = new THREE.Vector3().subVectors(mao, ombro);
  const d = Math.min(dir.length(), a + b - 0.002); dir.normalize();
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
  const p = polo.clone().addScaledVector(dir, -polo.dot(dir)).normalize();
  const cot = ombro.clone().addScaledVector(dir, x).addScaledVector(p, h);
  const pulso = cot.clone().lerp(mao, 0.76), luva = cot.clone().lerp(mao, 0.86);
  g.add(malha(esf(0.09, 12), M.terno, ombro.x, ombro.y, ombro.z));
  g.add(coneEntre(ombro, cot, 0.084, 0.067, M.terno, 12, 1));
  g.add(malha(esf(0.067, 10), M.terno, cot.x, cot.y, cot.z));
  g.add(coneEntre(cot, pulso, 0.065, 0.052, M.terno, 12, 1));
  g.add(coneEntre(pulso, luva, 0.047, 0.044, M.camisa, 12, 1));
  g.add(capEntre(luva, mao, 0.041, M.luva, 10));
  const punho = malha(esf(0.05, 12), M.luva, mao.x, mao.y, mao.z); punho.scale.set(0.82, 1.05, 1.25); g.add(punho);
  for (let i = 0; i < 4; i++) g.add(malha(esf(0.017, 6), M.luva, mao.x, mao.y - 0.038, mao.z - 0.042 + i * 0.027));      // dedos fechados por baixo da peça
}
export function armarAliado(g) {
  const u = g.userData;
  const conj = new THREE.Group(); u.fig.add(conj);
  const M = { terno: u.mat.terno, camisa: u.mat.camisa, luva: new THREE.MeshStandardMaterial({ color: 0xb39a6c, map: tex.trama(), roughness: 0.95, metalness: 0 }) };
  // escopeta na altura do peito, apontando para a frente e um pouco para dentro
  const esc = criarEscopeta(); esc.scale.setScalar(0.8);
  const giro = 0.3, base = V(0.15, 1.17, -0.27);
  esc.position.copy(base); esc.rotation.y = giro; conj.add(esc);
  const naArma = (x, y, z) => V(base.x + (x * Math.cos(giro) + z * Math.sin(giro)) * 0.8, base.y + y * 0.8, base.z + (-x * Math.sin(giro) + z * Math.cos(giro)) * 0.8);
  const maoD = naArma(0.07, -0.04, 0.12);        // mão direita por fora do punho da coronha, perto do gatilho
  const maoE = naArma(-0.078, -0.045, -0.36);    // mão esquerda por fora da bomba
  bracoAte(conj, V(0.252, 1.42, 0), maoD, 0.3, 0.3, V(0.6, -0.5, 0.6), M);
  bracoAte(conj, V(-0.252, 1.42, 0), maoE, 0.34, 0.34, V(-0.5, -0.85, 0.1), M);
  u.conjunto = conj;
  u.boca = naArma(0, 0.012, -0.72);
  return conj;
}

// Escopeta de bomba: cano e tubo do carregador em aço, caixa da culatra, bomba e coronha de madeira.
let _matEscopeta = null;
export function criarEscopeta() {
  const g = new THREE.Group();
  if (!_matEscopeta) _matEscopeta = { aco: mat(0x33373e, { metal: 0.6, rugosidade: 0.38 }), mad: new THREE.MeshStandardMaterial({ map: tex.madeira(), metalness: 0, roughness: 0.45 }), preto: new THREE.MeshStandardMaterial({ color: 0x101112, roughness: 0.85, metalness: 0 }) };
  const { aco, mad, preto } = _matEscopeta;
  const deitado = o => { o.rotation.x = Math.PI / 2; return o; };
  g.add(deitado(malha(cil(0.016, 0.016, 0.62, 10), aco, 0, 0.012, -0.41)));                    // cano
  g.add(deitado(malha(cil(0.015, 0.015, 0.5, 10), aco, 0, -0.024, -0.35)));                    // tubo do carregador
  g.add(malha(caixaRedonda(0.03, 0.05, 0.02, 0.006, 2), aco, 0, -0.006, -0.59));                // braçadeira
  g.add(malha(esf(0.006, 6), aco, 0, 0.032, -0.705));                                           // massa de mira
  g.add(malha(caixaRedonda(0.046, 0.076, 0.22, 0.012, 2), aco, 0, -0.006, 0.0));                // caixa da culatra
  g.add(malha(caixaRedonda(0.006, 0.026, 0.07, 0.003, 1), preto, 0.022, 0.004, -0.02));         // janela de ejeção
  g.add(deitado(malha(cil(0.031, 0.031, 0.17, 12), mad, 0, -0.024, -0.36)));                    // bomba
  for (let i = 0; i < 5; i++) g.add(malha(new THREE.TorusGeometry(0.0315, 0.003, 5, 14), preto, 0, -0.024, -0.42 + i * 0.03));
  const guarda = malha(new THREE.TorusGeometry(0.026, 0.004, 5, 12, Math.PI), aco, 0, -0.044, 0.06); guarda.rotation.set(Math.PI, Math.PI / 2, 0); g.add(guarda);
  g.add(malha(caixaRedonda(0.006, 0.022, 0.008, 0.002, 1), aco, 0, -0.052, 0.055));             // gatilho
  const punho = malha(caixaRedonda(0.038, 0.062, 0.12, 0.016, 2), mad, 0, -0.03, 0.15); punho.rotation.x = -0.25; g.add(punho);
  const coronha = malha(caixaRedonda(0.042, 0.105, 0.28, 0.02, 2), mad, 0, -0.062, 0.31); coronha.rotation.x = -0.16; g.add(coronha);
  const soleira = malha(caixaRedonda(0.044, 0.11, 0.02, 0.008, 2), preto, 0, -0.085, 0.452); soleira.rotation.x = -0.16; g.add(soleira);
  return g;
}

// ---------------- Inimigo pequeno: robô voador com tela de TV e duas lâminas
// tela de tubo acesa: vidro abaulado com linhas de varredura, mira e reflexo (a cor vem do material)
const _telas = new Map();
export function texturaMira(tipo = 'mira') {
  if (_telas.has(tipo)) return _telas.get(tipo);
  const L = 256, A = 192, c = document.createElement('canvas'); c.width = L; c.height = A; const x = c.getContext('2d');
  const g = x.createRadialGradient(L / 2, A / 2, 10, L / 2, A / 2, 165); g.addColorStop(0, '#a2a2a2'); g.addColorStop(0.6, '#707070'); g.addColorStop(1, '#343434'); x.fillStyle = g; x.fillRect(0, 0, L, A);
  x.fillStyle = 'rgba(0,0,0,0.26)'; for (let y = 0; y < A; y += 4) x.fillRect(0, y, L, 1.6);
  x.strokeStyle = x.fillStyle = '#ffffff'; x.shadowColor = '#ffffff'; x.shadowBlur = 9; x.lineWidth = 6;
  x.beginPath(); x.arc(L / 2, A / 2, 44, 0, 7); x.stroke(); x.beginPath(); x.arc(L / 2, A / 2, 16, 0, 7); x.fill();
  x.lineWidth = 4; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; x.beginPath(); x.moveTo(L / 2 + Math.cos(a) * 30, A / 2 + Math.sin(a) * 30); x.lineTo(L / 2 + Math.cos(a) * 66, A / 2 + Math.sin(a) * 66); x.stroke(); }
  x.shadowBlur = 0; const r = x.createLinearGradient(0, 0, L * 0.7, A); r.addColorStop(0, 'rgba(255,255,255,0.34)'); r.addColorStop(0.35, 'rgba(255,255,255,0.04)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.beginPath(); x.moveTo(0, 0); x.lineTo(L * 0.62, 0); x.lineTo(L * 0.3, A); x.lineTo(0, A); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; _telas.set(tipo, t); return t;
}
// vidro abaulado: o meio da tela fica um pouco para a frente
let _gVidro = null;
function geoVidro() {
  if (_gVidro) return _gVidro;
  const g = new THREE.PlaneGeometry(1, 1, 10, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i) * 2, b = p.getY(i) * 2; p.setZ(i, (1 - a * a) * (1 - b * b) * 0.09); }
  g.computeVertexNormals(); return _gVidro = g;
}
let _pecasDrone = null;
export function criarDrone() {
  const g = new THREE.Group();
  const mMetal = mat(0x3a3b3d, { metal: 0.5, rugosidade: 0.45 }), mMoldura = mat(0x5a5b5c, { metal: 0.5, rugosidade: 0.45 }), mEscuro = mat(0x17181b, { metal: 0.3, rugosidade: 0.6 });
  if (!_pecasDrone) {                                             // peças fixas: guardadas uma vez e usadas por todos
    const arco = (lado) => new THREE.CatmullRomCurve3([new THREE.Vector3(0.33 * lado, -0.04, 0.05), new THREE.Vector3(0.43 * lado, -0.14, 0.03), new THREE.Vector3(0.4 * lado, -0.27, 0), new THREE.Vector3(0.24 * lado, -0.29, 0)]);
    _pecasDrone = { fioE: new THREE.TubeGeometry(arco(-1), 14, 0.013, 6), fioD: new THREE.TubeGeometry(arco(1), 14, 0.013, 6), luz: cil(0.2, 0.17, 0.05, 20), facho: new THREE.ConeGeometry(0.3, 0.42, 18, 1, true), botao: cil(0.09, 0.105, 0.07, 14), parafuso: esf(0.017, 6), mola: cil(0.022, 0.03, 0.06, 8) };
  }
  const P = _pecasDrone;
  const corpo = malha(caixaRedonda(0.62, 0.46, 0.4, 0.075), mMetal);
  g.add(corpo, malha(caixaRedonda(0.6, 0.44, 0.09, 0.04), mMoldura, 0, 0, -0.185), malha(caixaRedonda(0.5, 0.35, 0.03, 0.012), mEscuro, 0, 0, -0.226));
  const tela = malha(geoVidro(), new THREE.MeshBasicMaterial({ color: 0x2dff8c, map: texturaMira() }), 0, 0, -0.243); tela.scale.set(0.45, 0.31, 0.4); tela.rotation.y = Math.PI;
  for (const x of [-0.272, 0.272]) for (const y of [-0.19, 0.19]) g.add(malha(P.parafuso, mMoldura, x, y, -0.228));
  for (const lado of [-1, 1]) {
    const b = malha(P.botao, mMoldura, 0.335 * lado, 0.02, 0.02); b.rotation.z = -Math.PI / 2 * lado; const b2 = malha(P.botao, mEscuro, 0.372 * lado, 0.02, 0.02); b2.rotation.z = -Math.PI / 2 * lado; b2.scale.setScalar(0.62); g.add(b, b2);
  }
  const mFio = mat(0x3dff7a, { brilho: true }); g.add(malha(P.fioE, mFio), malha(P.fioD, mFio));
  const antena = malha(cil(0.011, 0.011, 0.2, 5), mMoldura, 0.1, 0.36, 0), mola = malha(P.mola, mEscuro, 0.1, 0.25, 0);
  const ponta = malha(esf(0.032, 8), mat(0xff4a40, { brilho: true }), 0.1, 0.47, 0);
  const brilho = new THREE.Sprite(mBrilhoPonta()); brilho.position.copy(ponta.position); brilho.scale.setScalar(0.24);
  // luz laranja embaixo, com o facho que o faz flutuar
  const anel = malha(P.luz, mat(0xffc25a, { brilho: true }), 0, -0.24, 0);
  const facho = malha(P.facho, mFachoDrone(), 0, -0.46, 0); facho.castShadow = false;
  const mLam = mat(0xc8d2dc, { metal: 0.9, rugosidade: 0.25 });
  const braçoE = new THREE.Group(); braçoE.position.set(-0.36, -0.05, 0);
  braçoE.add(malha(cap(0.05, 0.18, 6), mMoldura, 0, -0.08, 0));
  braçoE.add(malha(caixaRedonda(0.018, 0.07, 0.58, 0.008, 1), mLam, 0, -0.2, -0.25), malha(caixaRedonda(0.07, 0.09, 0.1, 0.02, 1), mat(0xc79a1e, { metal: 0.5 }), 0, -0.2, 0.0));
  braçoE.add(malha(caixaRedonda(0.022, 0.012, 0.56, 0.004, 1), mat(0x3dff7a, { brilho: true }), 0, -0.238, -0.25));      // fio da lâmina
  const braçoD = braçoE.clone(); braçoD.position.x = 0.36;
  g.add(tela, antena, mola, ponta, brilho, anel, facho, braçoE, braçoD);
  g.userData = { tela, braçoE, braçoD, anel };
  return g;
}
let _mBrilho = null, _mFacho = null;
const mBrilhoPonta = () => _mBrilho || (_mBrilho = new THREE.SpriteMaterial({ map: texturaBola(), color: 0xff4438, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
const mFachoDrone = () => _mFacho || (_mFacho = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'varying float vK; void main() { vK = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: 'varying float vK; void main() { gl_FragColor = vec4( vec3( 1.0, 0.62, 0.2 ) * pow( vK, 1.7 ) * 0.5, 1.0 ); }',
}));

// ---------------- Chefe da fase 1: TV Man Roxo Menor
// Inspirado na referência (fase-01): armadura preta pesada, ombreiras grandes, TV preta com chiado roxo,
// antenas atrás, lâminas roxas curvas nos antebraços e nas costas. Modelo próprio, só formas geométricas.
function laminaCurva(comp, larg, curva) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(comp * 0.45, curva * 0.2, comp, curva);           // borda de fora até a ponta
  s.quadraticCurveTo(comp * 0.5, curva * 0.1 + larg * 0.9, 0, larg);   // borda de dentro, mais fina
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, -larg / 2, -0.025);
  return g;
}

let _texChiado = null;
export function texturaChiado() {
  if (_texChiado) return _texChiado;
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const x = c.getContext('2d'); const img = x.createImageData(64, 64);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 120 + Math.random() * 135;
    img.data[i] = v; img.data[i + 1] = v * 0.85; img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.5, 0.5);
  _texChiado = t;
  return t;
}

export function criarTVManRoxo() {
  const g = new THREE.Group();
  const mArm = mat(0x1d1e23, { metal: 0.55, rugosidade: 0.45 });
  const mArm2 = mat(0x2b2d34, { metal: 0.5, rugosidade: 0.5 });
  const mRoxo = mat(0xb14dff, { brilho: true, dupla: true });
  const mJato = mat(0xc77dff, { brilho: true, transparente: true, opacidade: 0.85 });
  const mAviso = mAmareloAviso(), mAcoP = mat(0x8d9298, { metal: 0.8, rugosidade: 0.4 }), mVerdeRoxo = mRoxo, mEsc = mat(0x111216);

  const corpo = new THREE.Group(); g.add(corpo);
  // pernas com joelheiras, terminando em jatos (ele voa baixo)
  for (const lado of [-1, 1]) {
    corpo.add(malha(cap(0.15, 0.42), mArm, 0.21 * lado, 0.66, 0));
    corpo.add(malha(caixaRedonda(0.26, 0.2, 0.2, 0.06), mArm2, 0.21 * lado, 0.72, -0.1));
    corpo.add(malha(caixaRedonda(0.26, 0.16, 0.34, 0.06), mArm2, 0.21 * lado, 0.28, -0.04));
    const jato = malha(cil(0.11, 0.02, 0.38, 8), mJato, 0.21 * lado, 0.02, 0); jato.rotation.x = Math.PI;
    corpo.add(jato);
  }
  // tronco blindado
  const tronco = malha(cap(0.42, 0.45, 10), mArm, 0, 1.3, 0); tronco.scale.z = 0.75; corpo.add(tronco);
  corpo.add(malha(caixaRedonda(0.78, 0.55, 0.22, 0.08), mArm2, 0, 1.42, -0.24));         // placa do peito
  corpo.add(malha(caixaRedonda(0.7, 0.14, 0.62, 0.05), mArm2, 0, 0.98, 0));              // cinto
  for (const lado of [-1, 1]) {                                                            // alças cruzadas
    const a = malha(caixaRedonda(0.08, 0.6, 0.04, 0.015, 1), mat(0x111216), 0.16 * lado, 1.35, -0.36); a.rotation.z = 0.35 * lado; corpo.add(a);
  }
  const fivela = malha(new THREE.TorusGeometry(0.06, 0.018, 6, 12), mRoxo, 0, 0.98, -0.32); corpo.add(fivela);
  for (let i = 0; i < 3; i++) {                                                            // pontas roxas do cinto
    const p = malha(new THREE.ConeGeometry(0.04, 0.26, 5), mRoxo, -0.12 + i * 0.12, 0.83, -0.3); p.rotation.x = Math.PI; corpo.add(p);
  }
  // costas: núcleo roxo e duas lâminas grandes em forma de asa
  const nucleo = malha(new THREE.TorusGeometry(0.2, 0.05, 6, 18), mRoxo, 0, 1.45, 0.33); corpo.add(nucleo);
  for (const lado of [-1, 1]) {
    const asa = malha(laminaCurva(1.6, 0.32, 0.6), mRoxo, 0.3 * lado, 1.6, 0.34);
    asa.rotation.set(0, lado > 0 ? -0.25 : Math.PI + 0.25, 0.65);
    corpo.add(asa);
  }
  // braços: ombreira grande, antebraço com manopla e lâmina curva (as duas lâminas do ataque)
  const braço = (lado) => {
    const b = new THREE.Group(); b.position.set(0.62 * lado, 1.62, 0);
    b.add(malha(caixaRedonda(0.5, 0.32, 0.5, 0.08), mArm2, 0.06 * lado, 0.12, 0));       // ombreira
    b.add(malha(cap(0.14, 0.35), mArm, 0, -0.28, 0));
    b.add(malha(caixaRedonda(0.3, 0.36, 0.3, 0.06), mArm2, 0, -0.62, 0));                 // manopla
    const mao = maoRobo(0.46, lado, mArm2, mArm); mao.position.set(0, -0.78, 0); b.add(mao);
    b.add(malha(caixaRedonda(0.33, 0.07, 0.33, 0.025, 2), mAviso, 0, -0.76, 0), malha(caixaRedonda(0.02, 0.05, 0.16, 0.008, 1), mVerdeRoxo, 0.105 * lado, -0.42, -0.1));
    const ob = botaoLado(0.13, lado, mArm, mAviso); ob.position.set(0.3 * lado, 0.12, 0); b.add(ob);
    b.add(parafusos([[-0.13, 0.2, -0.25], [0.25 * lado, 0.2, -0.25], [-0.13, 0.04, -0.25], [0.25 * lado, 0.04, -0.25], [-0.1, -0.5, -0.155], [0.1, -0.5, -0.155]], 0.02, mAcoP));
    const lam = malha(laminaCurva(1.2, 0.22, 0.4 * lado), mRoxo, 0.17 * lado, -0.45, 0);
    lam.rotation.set(0, 0, -Math.PI / 2);                                                  // desce pelo lado de fora do antebraço e passa da mão
    b.add(lam);
    b.userData.lamina = lam;
    return b;
  };
  const braçoE = braço(-1), braçoD = braço(1);
  corpo.add(braçoE, braçoD);

  // peito no padrão da capa: placa amarela na barriga, respiros e parafusos
  corpo.add(malha(caixaRedonda(0.46, 0.12, 0.05, 0.02, 2), mAviso, 0, 1.2, -0.345), malha(caixaRedonda(0.2, 0.09, 0.05, 0.02, 2), mAviso, -0.0, 1.66, -0.35));
  for (const lado of [-1, 1]) {
    const r = respiro(0.07, mArm2, mEsc); r.position.set(0.29 * lado, 1.26, -0.355); corpo.add(r);
    corpo.add(malha(caixaRedonda(0.13, 0.055, 0.04, 0.015, 1), mAviso, 0.21 * lado, 0.72, -0.21), malha(new THREE.BoxGeometry(0.02, 0.22, 0.02), mRoxo, 0.2 * lado, 1.08, -0.31));
  }
  corpo.add(parafusos([[-0.34, 1.64, -0.35], [0.34, 1.64, -0.35], [-0.34, 1.42, -0.36], [0.34, 1.42, -0.36]], 0.024, mAcoP));

  // cabeça de TV preta com chiado roxo
  const cabeca = new THREE.Group(); cabeca.position.set(0, 2.2, 0.02); corpo.add(cabeca);
  cabeca.add(malha(caixaRedonda(1.0, 0.74, 0.62, 0.07), mArm));
  cabeca.add(malha(caixaRedonda(1.06, 0.1, 0.66, 0.04), mArm2, 0, 0.36, 0));             // aba de cima
  cabeca.add(malha(caixaRedonda(0.84, 0.58, 0.06, 0.03), mat(0x0c0c10), 0, -0.02, -0.3));
  const telaMat = new THREE.MeshBasicMaterial({ map: texturaChiado(), color: 0xc070ff });
  const tela = malha(new THREE.PlaneGeometry(0.74, 0.5), telaMat, 0, -0.02, -0.335); tela.rotation.y = Math.PI; cabeca.add(tela);
  // moldura com parafusos, botões dos lados, luz em cima e cara brava na tela
  cabeca.add(parafusos([[-0.44, 0.28, -0.31], [0.44, 0.28, -0.31], [-0.44, -0.31, -0.31], [0.44, -0.31, -0.31]], 0.028, mAcoP), malha(caixaRedonda(0.34, 0.06, 0.2, 0.02, 1), mRoxo, 0, 0.42, -0.1));
  for (const lado of [-1, 1]) { const b = botaoLado(0.13, lado, mArm2, mAviso); b.position.set(0.53 * lado, 0.02, 0); cabeca.add(b); }
  const mCara = mat(0xffffff, { brilho: true });
  cabeca.add(unir([-1, 1].map(l => { const o = malha(new THREE.BoxGeometry(0.17, 0.055, 0.012), mCara, 0.17 * l, 0.07, -0.342); o.rotation.z = 0.4 * l; return o; })
    .concat([-2, -1, 0, 1, 2].map(k => malha(new THREE.BoxGeometry(0.06, 0.028, 0.012), mCara, k * 0.07, -0.14 - (2 - Math.abs(k)) * 0.018, -0.342))), mCara));
  cabeca.add(malha(cil(0.018, 0.018, 0.75, 5), mArm2, 0.38, 0.7, 0.22));                // antena alta
  cabeca.add(malha(cil(0.018, 0.018, 0.45, 5), mArm2, -0.36, 0.55, 0.22));              // antena baixa
  cabeca.add(malha(caixaRedonda(0.26, 0.12, 0.12, 0.03, 1), mArm2, 0.38, 1.02, 0.22));

  g.scale.setScalar(1.35);
  g.userData = { corpo, braçoE, braçoD, telaMat, cabeca, chiado: telaMat.map };
  return g;
}

// Braços e mãos em primeira pessoa, de soldado: manga da farda camuflada dobrada, antebraço de gente, relógio,
// luva tática de meio dedo cor de areia (bem diferente do aço e da madeira da arma) com proteção de borracha nos nós.
// Cada dedo é uma fileira de falanges que dá a volta na peça por fora, com folga: nunca atravessa a arma.
const _cima = new THREE.Vector3(0, 1, 0);
function capEntre(a, b, r, m, seg = 8) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.0005, dir.length());
  const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 3, seg), m);
  o.position.copy(a).add(b).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(_cima, dir.normalize());
  return o;
}
// tronco de cone entre dois pontos (raio ra em a, rb em b), um pouco achatado como um braço
function coneEntre(a, b, ra, rb, m, seg = 16, achata = 0.88) {
  const dir = new THREE.Vector3().subVectors(b, a), len = Math.max(0.0005, dir.length());
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rb, ra, len, seg, 1), m);
  o.position.copy(a).add(b).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(_cima, dir.normalize());
  o.scale.set(1, 1, achata);
  return o;
}
let _matMaos = null;
function matMaos() {
  if (_matMaos) return _matMaos;
  const farda = tex.farda(); farda.repeat.set(2.2, 3.2);
  const trama = tex.trama(); trama.repeat.set(5, 5);
  const fardaDobra = farda.clone(); fardaDobra.repeat.set(2.2, 0.5); fardaDobra.needsUpdate = true;
  _matMaos = {
    pele: new THREE.MeshStandardMaterial({ map: tex.pele(), color: 0xf2dccb, roughness: 0.58, metalness: 0 }),
    unha: new THREE.MeshStandardMaterial({ color: 0xc99a86, roughness: 0.45, metalness: 0 }),
    luva: new THREE.MeshStandardMaterial({ color: 0xa48a5c, map: trama, roughness: 0.95, metalness: 0 }),
    couro: new THREE.MeshStandardMaterial({ color: 0x6d5838, roughness: 0.72, metalness: 0 }),
    borracha: new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.55, metalness: 0.1 }),
    farda: new THREE.MeshStandardMaterial({ map: farda, roughness: 0.96, metalness: 0 }),
    fardaDobra: new THREE.MeshStandardMaterial({ map: fardaDobra, color: 0xc9c9c9, roughness: 0.96, metalness: 0 }),
    aco: new THREE.MeshStandardMaterial({ color: 0x8a9098, roughness: 0.3, metalness: 0.9 }),
    vidro: new THREE.MeshStandardMaterial({ color: 0x0c1418, roughness: 0.08, metalness: 0.6 }),
  };
  return _matMaos;
}
// Dedo curvado: falanges ao longo de um arco (centro + raio) no plano dos eixos u e v, do ângulo a0 ao a1.
// A primeira falange fica dentro da luva; o resto é o dedo de fora, com a unha na ponta.
function dedoArco(g, M, centro, u, v, raio, a0, a1, r, falanges = 3) {
  const p = t => { const a = a0 + (a1 - a0) * t; return centro.clone().addScaledVector(u, Math.cos(a) * raio).addScaledVector(v, Math.sin(a) * raio); };
  for (let i = 0; i < falanges; i++) {
    const a = p(i / falanges), b = p((i + 1) / falanges), naLuva = i < 1, rr = r * (naLuva ? 1.1 : 1 - i * 0.07);
    g.add(capEntre(a, b, rr, naLuva ? M.luva : M.pele, 10));
    if (i === 1) g.add(malha(esf(r * 1.16, 10), M.luva, a.x, a.y, a.z));          // barra da luva de meio dedo
    else if (i > 1) g.add(malha(esf(rr * 1.07, 10), M.pele, a.x, a.y, a.z));       // dobra do dedo
  }
  const nó = p(0); g.add(malha(esf(r * 1.28, 10), M.borracha, nó.x, nó.y, nó.z));  // proteção do nó
  const ponta = p(1), antes = p(1 - 0.5 / falanges), fora = ponta.clone().sub(centro).normalize();
  const unha = malha(esf(r * 0.55, 8), M.unha, 0, 0, 0); unha.position.copy(ponta).lerp(antes, 0.35).addScaledVector(fora, r * 0.42); unha.scale.set(1, 0.5, 1); g.add(unha);
}
// dedo reto (indicador ao longo da arma, polegar): pontos em sequência; o primeiro trecho fica dentro da luva
function dedoReto(g, M, pontos, r) {
  for (let i = 0; i < pontos.length - 1; i++) {
    const naLuva = i === 0, rr = r * (naLuva ? 1.1 : 1 - i * 0.06);
    g.add(capEntre(pontos[i], pontos[i + 1], rr, naLuva ? M.luva : M.pele, 10));
    if (i === 1) g.add(malha(esf(r * 1.16, 10), M.luva, pontos[i].x, pontos[i].y, pontos[i].z));
  }
  g.add(malha(esf(r * 1.25, 10), M.borracha, pontos[0].x, pontos[0].y, pontos[0].z));
}
// Do pulso para o corpo: cano da luva com tira, pulso e antebraço de pele, manga da farda dobrada e a manga
// seguindo até sumir fora da tela. "relogio" põe o relógio no pulso (braço esquerdo).
function antebraco(g, M, pulso, dir, relogio = false) {
  dir = dir.clone().normalize();
  const em = d => pulso.clone().addScaledVector(dir, d);
  g.add(capEntre(em(-0.004), em(0.026), 0.0375, M.luva, 12));                       // cano da luva
  g.add(coneEntre(em(0.012), em(0.027), 0.0395, 0.0395, M.borracha, 14, 0.95));     // tira de velcro
  g.add(coneEntre(em(0.022), em(0.075), 0.0305, 0.034, M.pele, 16));                // pulso
  g.add(coneEntre(em(0.075), em(0.15), 0.034, 0.041, M.pele, 16));                  // começo do antebraço
  if (relogio) {
    g.add(coneEntre(em(0.05), em(0.068), 0.0335, 0.0345, M.borracha, 16));          // pulseira
    const lado = new THREE.Vector3().crossVectors(dir, _cima).normalize(), topo = new THREE.Vector3().crossVectors(lado, dir).normalize();
    const cx = em(0.059).addScaledVector(topo, 0.031);
    const caixa = malha(cil(0.0165, 0.0165, 0.009, 16), M.aco, cx.x, cx.y, cx.z); caixa.quaternion.setFromUnitVectors(_cima, topo); g.add(caixa);
    const vd = cx.clone().addScaledVector(topo, 0.0048);
    const vidro = malha(cil(0.0135, 0.0135, 0.002, 16), M.vidro, vd.x, vd.y, vd.z); vidro.quaternion.setFromUnitVectors(_cima, topo); g.add(vidro);
  }
  // manga dobrada duas vezes (rolo grosso) e o resto da manga, mais larga perto do cotovelo
  g.add(coneEntre(em(0.118), em(0.172), 0.046, 0.05, M.fardaDobra, 18, 0.92));
  g.add(coneEntre(em(0.127), em(0.161), 0.0495, 0.0525, M.fardaDobra, 18, 0.92));
  g.add(coneEntre(em(0.165), em(0.4), 0.0475, 0.066, M.farda, 18, 0.92));
  g.add(coneEntre(em(0.4), em(1.05), 0.066, 0.092, M.farda, 18, 0.92));
}

// Mãos segurando a AK (filhas da arma: andam junto no recuo, no passo e na mira).
export function criarMaosAK() {
  const M = matMaos();
  // ---- mão direita na empunhadura (o grupo acompanha a inclinação dela): 3 dedos dão a volta pela frente,
  //      o indicador fica esticado ao lado da caixa da culatra, o polegar passa por trás
  const d = new THREE.Group(); d.position.set(0, -0.095, 0.062); d.rotation.x = -0.3;
  const X = V(1, 0, 0), Zf = V(0, 0, -1);
  d.add(malha(caixaRedonda(0.03, 0.1, 0.085, 0.014, 3), M.luva, 0.043, 0.0, 0.012));          // costas da mão, encostada no lado direito
  d.add(malha(caixaRedonda(0.012, 0.066, 0.058, 0.005, 2), M.borracha, 0.061, 0.006, 0.012));  // proteção das costas da mão
  d.add(malha(esf(0.024, 12), M.couro, 0.03, 0.03, 0.04));                                     // base do polegar
  for (let i = 0; i < 3; i++) dedoArco(d, M, V(0, 0.018 - i * 0.026, 0.0), X, Zf, 0.04, -0.15, 3.25, i === 2 ? 0.0105 : 0.012, 4);
  dedoReto(d, M, [V(0.036, 0.05, -0.012), V(0.032, 0.059, -0.04), V(0.029, 0.064, -0.064), V(0.028, 0.066, -0.084)], 0.0112);   // indicador ao longo da arma
  dedoReto(d, M, [V(0.04, 0.052, 0.045), V(-0.005, 0.057, 0.045), V(-0.034, 0.058, 0.04), V(-0.04, 0.05, 0.004)], 0.012);         // polegar por trás
  antebraco(d, M, V(0.05, -0.07, 0.055), V(0.5, -0.72, 1));

  // ---- mão esquerda no guarda-mão: palma do lado esquerdo (o lado que a câmera vê), dedos passando por baixo
  //      e subindo do lado direito, polegar esticado para a frente
  const e = new THREE.Group(); e.position.set(0, -0.008, -0.34);
  const Y = V(0, 1, 0);
  const palma = malha(caixaRedonda(0.032, 0.084, 0.112, 0.015, 3), M.luva, -0.045, -0.012, 0.0); palma.rotation.z = 0.3; e.add(palma);
  const costas = malha(caixaRedonda(0.011, 0.05, 0.078, 0.005, 2), M.borracha, -0.0625, -0.004, -0.004); costas.rotation.z = 0.3; e.add(costas);
  e.add(malha(esf(0.022, 12), M.couro, -0.04, 0.006, 0.042));                                   // base do polegar
  for (let i = 0; i < 4; i++) dedoArco(e, M, V(0, -0.002, 0.037 - i * 0.0245), X, Y, 0.043, -2.7, 0.3, i === 3 ? 0.0105 : 0.012, 4);
  dedoReto(e, M, [V(-0.042, 0.016, 0.03), V(-0.039, 0.027, 0.004), V(-0.036, 0.032, -0.024), V(-0.034, 0.033, -0.046)], 0.012);   // polegar
  antebraco(e, M, V(-0.05, -0.045, 0.06), V(-0.42, -0.6, 1), true);
  return { d, e };
}

// Punho fechado com antebraço (golpe de perto).
export function criarPunhoFechado(lado = -1) {
  const M = matMaos();
  const g = new THREE.Group();
  g.add(malha(caixaRedonda(0.088, 0.078, 0.085, 0.026, 3), M.luva));
  g.add(malha(caixaRedonda(0.08, 0.03, 0.03, 0.012, 2), M.borracha, 0, 0.026, -0.036));        // proteção dos nós
  for (let i = 0; i < 4; i++) {                                                                 // dedos dobrados, de fora da luva
    const x = -0.031 + i * 0.0205;
    g.add(capEntre(V(x, 0.014, -0.047), V(x, -0.02, -0.047), 0.0112, M.pele, 10));
    g.add(capEntre(V(x, -0.022, -0.044), V(x, -0.024, -0.02), 0.0105, M.pele, 10));
  }
  g.add(capEntre(V(0.046 * -lado, -0.012, 0.02), V(0.036 * -lado, -0.014, -0.04), 0.0135, M.pele, 10));     // polegar por fora
  antebraco(g, M, V(0, -0.02, 0.05), V(0.35 * lado, -0.45, 1), lado < 0);
  return g;
}

let _texClarao = null;
export function texturaClarao() {
  if (_texClarao) return _texClarao;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(0.3, 'rgba(255,200,80,0.9)'); gr.addColorStop(1, 'rgba(255,120,0,0)');
  x.fillStyle = gr;
  x.beginPath();
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 12 : 31; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
  x.fill();
  _texClarao = new THREE.CanvasTexture(c);
  return _texClarao;
}

let _texFumaca = null;
export function texturaBola() {
  if (_texFumaca) return _texFumaca;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  _texFumaca = new THREE.CanvasTexture(c);
  return _texFumaca;
}
