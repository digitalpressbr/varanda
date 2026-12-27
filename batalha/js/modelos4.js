// Modelos da fase 4 (próprios, feitos com formas geométricas): jipe capotado, raio da tempestade e o chefe
// TV Man de Cabeça Destacável (corpo e cabeça são dois modelos separados, porque a cabeça sai voando).
import * as THREE from 'three';
import { mat, caixaRedonda, texturaChiado, texturaBola, maoRobo, mAmareloAviso, botaoLado, parafusos, respiro } from './modelos.js';
import { tex } from './texturas.js';

const cap = (r, c, s = 10) => new THREE.CapsuleGeometry(r, c, 4, s);
const cil = (r1, r2, h, s = 12) => new THREE.CylinderGeometry(r1, r2, h, s);
const esf = (r, s = 12) => new THREE.SphereGeometry(r, s, Math.max(6, s * 0.75 | 0));
function malha(geo, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; }

// ---------------------------------------------------------------- jipe capotado (pneus para cima)
// Fica de cabeça para baixo, apoiado na capota e no para-brisa. Comprimento ao longo do eixo z do grupo.
export function criarJipeCapotado() {
  const g = new THREE.Group(), j = new THREE.Group(); g.add(j);
  const mLata = new THREE.MeshStandardMaterial({ map: tex.riscos(), color: 0x8f9c5e, roughness: 0.82, metalness: 0.1 });
  const mBaixo = new THREE.MeshStandardMaterial({ map: tex.riscos(), color: 0x5d5f55, roughness: 0.9, metalness: 0.15 });
  const mFerro = new THREE.MeshStandardMaterial({ color: 0x777a7c, roughness: 0.7, metalness: 0.25 });
  const mPneu = new THREE.MeshStandardMaterial({ color: 0x2b2b2c, roughness: 0.95, metalness: 0 });
  const mCubo = new THREE.MeshStandardMaterial({ color: 0x8f9c5e, roughness: 0.7, metalness: 0.2 });
  const mLona = new THREE.MeshStandardMaterial({ color: 0x4b4a36, roughness: 1, metalness: 0, map: tex.tecido ? tex.tecido() : null });
  const mVidro = new THREE.MeshStandardMaterial({ color: 0x9fb4bd, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.45 });
  const mFarol = mat(0xd9d6c4, { rugosidade: 0.2, metal: 0.6 });
  // carroceria (de cabeça para baixo: o assoalho fica em cima)
  j.add(malha(caixaRedonda(1.72, 0.6, 3.5, 0.1), mLata, 0, 0.95, 0.1));
  j.add(malha(caixaRedonda(1.5, 0.5, 1.25, 0.1), mLata, 0, 0.9, -1.6));                      // capô
  j.add(malha(new THREE.BoxGeometry(1.62, 0.1, 3.9), mBaixo, 0, 1.28, -0.1));                // assoalho e chassi
  for (const x of [-0.55, 0.55]) j.add(malha(new THREE.BoxGeometry(0.12, 0.14, 4.0), mFerro, x, 1.36, -0.1));   // longarinas
  for (const sx of [-1, 1]) for (const z of [-1.4, 1.2]) {                                   // para-lamas
    const p = malha(caixaRedonda(0.34, 0.12, 1.05, 0.05), mLata, sx * 0.98, 1.0, z); j.add(p);
  }
  // grade e faróis (na frente, -z)
  j.add(malha(new THREE.BoxGeometry(1.1, 0.42, 0.06), mFerro, 0, 0.9, -2.24));
  for (let i = -3; i <= 3; i++) j.add(malha(new THREE.BoxGeometry(0.05, 0.36, 0.03), mLata, i * 0.13, 0.9, -2.28));
  for (const x of [-0.56, 0.56]) { const f = malha(cil(0.13, 0.13, 0.08, 14), mFarol, x, 0.92, -2.27); f.rotation.x = Math.PI / 2; j.add(f); }
  // para-choques
  j.add(malha(new THREE.BoxGeometry(1.86, 0.13, 0.13), mFerro, 0, 1.12, -2.36), malha(new THREE.BoxGeometry(1.86, 0.13, 0.13), mFerro, 0, 1.12, 1.96));
  // eixos, cardã e diferenciais (a parte de baixo do jipe, virada para o céu)
  for (const z of [-1.4, 1.2]) {
    const e = malha(cil(0.065, 0.065, 1.9, 8), mFerro, 0, 1.5, z); e.rotation.z = Math.PI / 2; j.add(e);
    j.add(malha(esf(0.17, 10), mFerro, 0, 1.5, z));
  }
  const cardan = malha(cil(0.045, 0.045, 2.6, 6), mFerro, 0, 1.47, -0.1); cardan.rotation.x = Math.PI / 2; j.add(cardan);
  const escape = malha(cil(0.05, 0.05, 2.2, 6), mBaixo, 0.5, 1.4, 0.7); escape.rotation.x = Math.PI / 2; j.add(escape);
  j.add(malha(caixaRedonda(0.5, 0.2, 0.7, 0.06), mBaixo, -0.3, 1.4, -1.5));                  // cárter do motor
  // quatro rodas para cima, cada uma virada de um jeito
  const rodas = [];
  for (const sx of [-1, 1]) for (const z of [-1.4, 1.2]) {
    const r = new THREE.Group(); r.position.set(sx * 0.98, 1.5, z);
    const pneu = malha(new THREE.TorusGeometry(0.3, 0.15, 10, 20), mPneu); pneu.rotation.y = Math.PI / 2;
    const aro = malha(cil(0.2, 0.2, 0.2, 14), mCubo); aro.rotation.z = Math.PI / 2;
    const calota = malha(cil(0.09, 0.09, 0.26, 8), mFerro); calota.rotation.z = Math.PI / 2;
    r.add(pneu, aro, calota);
    for (let k = 0; k < 5; k++) { const pf = malha(esf(0.025, 6), mFerro, sx * 0.11, Math.cos(k * 1.257) * 0.14, Math.sin(k * 1.257) * 0.14); r.add(pf); }
    r.rotation.x = (sx + z) * 1.3;
    if (z < 0) r.rotation.y = sx * 0.28;                                                      // rodas da frente esterçadas
    j.add(r); rodas.push(r);
  }
  // estepe na traseira
  const estepe = new THREE.Group(); estepe.position.set(0.25, 0.92, 2.0);
  estepe.add(malha(new THREE.TorusGeometry(0.3, 0.15, 10, 20), mPneu), malha((() => { const c = cil(0.2, 0.2, 0.2, 14); c.rotateX(Math.PI / 2); return c; })(), mCubo));
  j.add(estepe);
  // o que encosta no chão: quadro do para-brisa (amassado), santantônio e a lona da capota
  const quadro = new THREE.Group(); quadro.position.set(0, 0.62, -0.95); quadro.rotation.x = -0.42;
  quadro.add(malha(new THREE.BoxGeometry(1.5, 0.06, 0.06), mFerro, 0, -0.56, 0), malha(new THREE.BoxGeometry(0.06, 0.6, 0.06), mFerro, -0.74, -0.28, 0),
    malha(new THREE.BoxGeometry(0.06, 0.6, 0.06), mFerro, 0.74, -0.28, 0), malha(new THREE.BoxGeometry(1.42, 0.52, 0.02), mVidro, 0, -0.28, 0));
  j.add(quadro);
  for (const z of [0.25, 1.45]) {
    j.add(malha(cil(0.045, 0.045, 0.62, 6), mFerro, -0.8, 0.33, z), malha(cil(0.045, 0.045, 0.62, 6), mFerro, 0.8, 0.33, z));
    const t = malha(cil(0.045, 0.045, 1.6, 6), mFerro, 0, 0.04, z); t.rotation.z = Math.PI / 2; j.add(t);
  }
  j.add(malha(caixaRedonda(1.58, 0.07, 1.5, 0.03), mLona, 0, 0.07, 0.85));                    // lona amassada no chão
  for (const x of [-0.42, 0.42]) j.add(malha(caixaRedonda(0.52, 0.5, 0.5, 0.1), mLona, x, 0.42, 0.05));   // bancos
  const volante = malha(new THREE.TorusGeometry(0.19, 0.025, 6, 16), mBaixo, -0.42, 0.48, -0.55); volante.rotation.x = 1.1; j.add(volante);
  // galão que caiu ao lado
  const galao = malha(caixaRedonda(0.36, 0.5, 0.18, 0.05), mLata, 1.35, 0.1, 0.9); galao.rotation.set(Math.PI / 2, 0.5, 0); j.add(galao);
  j.rotation.set(-0.035, 0, 0.07);                                                            // meio torto, como caiu
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData = { rodas };
  return g;
}

// ---------------------------------------------------------------- raio (um risco quebrado do céu até a árvore, com dois galhos)
export function geoRaio(de, ate, semente = 1) {
  let s = semente * 9301 + 49297; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const pos = [], ind = [];
  const A = new THREE.Vector3(), B = new THREE.Vector3(), d = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3(), cima = new THREE.Vector3(0, 1, 0);
  const trecho = (p, q, r) => {                               // prisma de 3 lados entre dois pontos
    d.subVectors(q, p).normalize(); n1.crossVectors(d, Math.abs(d.y) > 0.95 ? cima.set(1, 0, 0) : cima.set(0, 1, 0)).normalize(); n2.crossVectors(d, n1);
    const b = pos.length / 3;
    for (const pt of [p, q]) for (let k = 0; k < 3; k++) {
      const a = k * 2.094, cx = Math.cos(a) * r, sx = Math.sin(a) * r;
      pos.push(pt.x + n1.x * cx + n2.x * sx, pt.y + n1.y * cx + n2.y * sx, pt.z + n1.z * cx + n2.z * sx);
    }
    for (let k = 0; k < 3; k++) { const k2 = (k + 1) % 3; ind.push(b + k, b + 3 + k, b + k2, b + k2, b + 3 + k, b + 3 + k2); }
  };
  const caminho = (p0, p1, n, desvio, r) => {
    const pts = [p0.clone()];
    for (let i = 1; i < n; i++) {
      const t = i / n, p = new THREE.Vector3().lerpVectors(p0, p1, t), k = desvio * (1 - t * 0.6);
      p.x += (rnd() - 0.5) * k; p.z += (rnd() - 0.5) * k; p.y += (rnd() - 0.5) * k * 0.3; pts.push(p);
    }
    pts.push(p1.clone());
    for (let i = 0; i < pts.length - 1; i++) trecho(pts[i], pts[i + 1], r * (0.75 + 0.25 * (i / pts.length)));
    return pts;
  };
  const pts = caminho(A.copy(de), B.copy(ate), 11, 7.5, 0.32);
  for (const i of [3, 6]) {                                   // dois galhos mais finos
    const p = pts[i], fim = p.clone().add(new THREE.Vector3((rnd() - 0.5) * 22, -7 - rnd() * 8, (rnd() - 0.5) * 22));
    caminho(p, fim, 5, 4, 0.13);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ind);
  g.computeBoundingSphere();
  return g;
}

// ---------------------------------------------------------------- chefe da fase 4: TV Man de Cabeça Destacável
// Corpo alto de terno escuro com uma faixa de luz azul-esverdeada e o encaixe do pescoço; a cabeça é uma TV antiga
// com duas torretas pequenas em cima e um jato embaixo. São dois grupos separados.
export function criarTVManCabeca() {
  const E = 1.3;
  const corpo = new THREE.Group(), fig = new THREE.Group(); corpo.add(fig); fig.scale.setScalar(E);
  const mTerno = new THREE.MeshStandardMaterial({ color: 0x1d2530, roughness: 0.82, metalness: 0.05, map: tex.tecido ? tex.tecido() : null });
  const mCalca = mat(0x141a22, { rugosidade: 0.86, metal: 0.05 });
  const mSapato = mat(0x0b0b0d, { rugosidade: 0.3, metal: 0.3 });
  const mMetal = mat(0x3a4048, { metal: 0.8, rugosidade: 0.35 });
  const mClaro = mat(0x8b939c, { metal: 0.9, rugosidade: 0.25 });
  const luzMat = new THREE.MeshBasicMaterial({ color: 0x3df0e0, fog: false });
  const perna = lado => {
    const q = new THREE.Group(); q.position.set(lado * 0.3, 1.45, 0);
    q.add(malha(cap(0.19, 0.42), mCalca, 0, -0.36, 0), malha(esf(0.17, 10), mMetal, 0, -0.72, 0), malha(cap(0.16, 0.44), mCalca, 0, -1.06, 0),
      malha(caixaRedonda(0.3, 0.17, 0.52, 0.06), mSapato, 0, -1.37, -0.08));
    fig.add(q); return q;
  };
  const pernaE = perna(-1), pernaD = perna(1);
  const tronco = new THREE.Group(); tronco.position.y = 1.45; fig.add(tronco);
  tronco.add(malha(caixaRedonda(0.82, 0.3, 0.46, 0.1), mCalca, 0, 0.08, 0), malha(caixaRedonda(0.86, 0.09, 0.5, 0.03), mSapato, 0, 0.24, 0),
    malha(caixaRedonda(1.06, 1.12, 0.56, 0.16), mTerno, 0, 0.86, 0),
    malha(caixaRedonda(1.2, 0.3, 0.6, 0.12), mTerno, 0, 1.3, 0));
  // lapelas e a faixa de luz em V no peito (apaga quando a cabeça sai)
  for (const lado of [-1, 1]) {
    const lap = malha(new THREE.BoxGeometry(0.07, 0.8, 0.03), luzMat, lado * 0.17, 0.98, -0.29); lap.rotation.z = lado * 0.3; tronco.add(lap);
    tronco.add(malha(new THREE.BoxGeometry(0.03, 0.5, 0.03), luzMat, lado * 0.46, 0.7, -0.285));
  }
  tronco.add(malha(esf(0.045, 8), mClaro, 0, 0.62, -0.3), malha(esf(0.045, 8), mClaro, 0, 0.42, -0.3));
  // encaixe do pescoço: aro de metal com o anel de luz
  tronco.add(malha(cil(0.24, 0.3, 0.2, 14), mMetal, 0, 1.54, 0));
  const aro = malha(new THREE.TorusGeometry(0.25, 0.035, 8, 22), luzMat, 0, 1.64, 0); aro.rotation.x = Math.PI / 2; tronco.add(aro);
  tronco.add(malha(cil(0.1, 0.1, 0.12, 10), mClaro, 0, 1.68, 0));
  const braco = lado => {
    const b = new THREE.Group(); b.position.set(lado * 0.69, 1.28, 0);
    b.add(malha(esf(0.2, 10), mTerno, 0, 0, 0), malha(cap(0.15, 0.4), mTerno, 0, -0.38, 0), malha(esf(0.13, 10), mMetal, 0, -0.7, 0),
      malha(cap(0.12, 0.38), mMetal, 0, -1.0, 0), maoRobo(0.4, lado, mMetal, mClaro).translateY(-1.22), malha(cil(0.15, 0.15, 0.07, 14), mAmareloAviso(), 0, -0.84, 0));
    const pulso = malha(new THREE.TorusGeometry(0.125, 0.025, 6, 16), luzMat, 0, -1.2, 0); pulso.rotation.x = Math.PI / 2; b.add(pulso);
    tronco.add(b); return b;
  };
  const bracoE = braco(-1), bracoD = braco(1);
  corpo.userData = { fig, tronco, pernaE, pernaD, bracoE, bracoD, luzMat, alturaPescoco: (1.45 + 1.74) * E, alturaCabeca: (1.45 + 1.74) * E + 0.72 };

  // ---- cabeça: TV antiga
  const cabeca = new THREE.Group(), c = new THREE.Group(); cabeca.add(c); c.scale.setScalar(1.15);
  const mCaixa = mat(0x22262c, { metal: 0.6, rugosidade: 0.45 });
  const mMoldura = mat(0x0e1013, { rugosidade: 0.5, metal: 0.3 });
  c.add(malha(caixaRedonda(1.5, 1.12, 0.95, 0.12), mCaixa));
  c.add(malha(caixaRedonda(1.34, 0.98, 0.08, 0.05), mMoldura, 0, 0, -0.46));
  const chiado = texturaChiado().clone(); chiado.needsUpdate = true;
  const telaMat = new THREE.MeshBasicMaterial({ map: chiado, color: 0x3fd8cf, fog: false });
  const tela = malha(new THREE.PlaneGeometry(1.2, 0.84), telaMat, 0, 0, -0.505); tela.rotation.y = Math.PI; c.add(tela);
  const olhoMat = new THREE.MeshBasicMaterial({ color: 0xeafffb, fog: false });
  for (const sx of [-1, 1]) c.add(malha(caixaRedonda(0.24, 0.13, 0.02, 0.03), olhoMat, sx * 0.27, 0.1, -0.512));
  c.add(malha(new THREE.BoxGeometry(0.34, 0.04, 0.02), olhoMat, 0, -0.2, -0.512));                     // boca reta
  for (let i = 0; i < 3; i++) c.add(malha(cil(0.045, 0.045, 0.05, 10), mMoldura, 0.79, -0.18 - i * 0.14, -0.2));   // botões do lado
  for (let i = 0; i < 5; i++) c.add(malha(new THREE.BoxGeometry(0.02, 0.5, 0.42), mMoldura, -0.76, 0.02, -0.22 + i * 0.1));   // grade de ventilação
  c.add(parafusos([[-0.7, 0.51, -0.45], [0.7, 0.51, -0.45], [-0.7, -0.51, -0.45], [0.7, -0.51, -0.45]], 0.035, mClaro));
  { const b = botaoLado(0.15, 1, mCaixa, mAmareloAviso()); b.position.set(0.79, 0.2, -0.1); c.add(b); }
  c.add(malha(caixaRedonda(0.9, 0.5, 0.3, 0.1), mCaixa, 0, 0, 0.55));                                   // tubo de imagem atrás
  // antenas
  for (const sx of [-1, 1]) {
    const a = malha(cil(0.012, 0.018, 0.8, 5), mMoldura, sx * 0.14, 0.92, 0.2); a.rotation.z = -sx * 0.42; c.add(a);
    c.add(malha(esf(0.035, 8), mMoldura, sx * 0.3, 1.28, 0.2));
  }
  c.add(malha(cil(0.09, 0.11, 0.07, 10), mMoldura, 0, 0.59, 0.2));
  // duas torretas pequenas em cima (base, giro e cano com a ponta vermelha)
  const torreMat = new THREE.MeshBasicMaterial({ color: 0x7a1a12, fog: false });
  const bocas = [];
  for (const sx of [-1, 1]) {
    const t = new THREE.Group(); t.position.set(sx * 0.55, 0.62, -0.12);
    const cano = malha(cil(0.045, 0.055, 0.46, 10), mMoldura, 0, 0.14, -0.3); cano.rotation.x = Math.PI / 2;
    const ponta = malha(cil(0.06, 0.06, 0.05, 10), torreMat, 0, 0.14, -0.55); ponta.rotation.x = Math.PI / 2;
    t.add(malha(cil(0.16, 0.18, 0.09, 12), mCaixa, 0, 0, 0), malha(esf(0.15, 12), mCaixa, 0, 0.13, 0), cano, ponta,
      malha(new THREE.BoxGeometry(0.08, 0.08, 0.16), mMoldura, 0, 0.14, 0.14));
    c.add(t);
    bocas.push(new THREE.Vector3(sx * 0.55, 0.76, -0.7).multiplyScalar(1.15));
  }
  // pino de encaixe e jato embaixo (acende quando voa)
  c.add(malha(cil(0.2, 0.26, 0.18, 12), mCaixa, 0, -0.64, 0));
  const jatoMat = new THREE.SpriteMaterial({ map: texturaBola(), color: 0x49ffe9, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false });
  const jato = new THREE.Sprite(jatoMat); jato.position.set(0, -0.86, 0); jato.scale.set(0.9, 1.3, 1); c.add(jato);
  cabeca.rotation.order = 'YXZ';
  cabeca.userData = { telaMat, chiado, olhoMat, torreMat, bocas, jatoMat };
  for (const o of [corpo, cabeca]) o.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  return { corpo, cabeca };
}

// linha vermelha da mira das torretas (uma por torreta): vai da boca do cano até o alvo
let _gMira = null;
export function criarMiraTorreta() {
  if (!_gMira) { _gMira = new THREE.CylinderGeometry(0.022, 0.022, 1, 5); _gMira.rotateX(Math.PI / 2); _gMira.translate(0, 0, 0.5); }
  const m = new THREE.Mesh(_gMira, new THREE.MeshBasicMaterial({ color: 0xff2414, transparent: true, opacity: 0.75, fog: false, depthWrite: false }));
  m.visible = false; m.frustumCulled = false;
  return m;
}
