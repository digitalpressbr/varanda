// Modelos da fase 3 (próprios, feitos com formas geométricas): soldado-robô de corpo inteiro, tiro de laser,
// Caixa de Som Gigante, onda sonora e fio elétrico.
import * as THREE from 'three';
import { mat, caixaRedonda, maoRobo, mAmareloAviso, botaoLado, parafusos } from './modelos.js';
import { tex } from './texturas.js';
import { criarEscudoEnergia } from './modelos5.js';
import { pintar } from './pintura.js';

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const EIXO_Y = new THREE.Vector3(0, 1, 0);
const cap = (r, c, s = 8) => new THREE.CapsuleGeometry(r, c, 4, s);
const cil = (r1, r2, h, s = 12) => new THREE.CylinderGeometry(r1, r2, h, s);
const esf = (r, s = 12) => new THREE.SphereGeometry(r, s, Math.max(6, s * 0.75 | 0));
function malha(geo, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; }

// Junta várias peças numa malha só, com a cor de cada peça gravada nos vértices: um soldado inteiro vira poucas
// malhas, e o celular desenha vários ao mesmo tempo sem pesar.
export function juntar(pecas) {
  const pos = [], nor = [], uv = [], cor = [];
  for (const pc of pecas) {
    const g = pc.g.index ? pc.g.toNonIndexed() : pc.g.clone();
    if (pc.quat) _q.copy(pc.quat); else { _e.set(...(pc.rot || [0, 0, 0])); _q.setFromEuler(_e); }
    _p.set(...(pc.pos || [0, 0, 0])); _s.set(...(pc.esc || [1, 1, 1]));
    g.applyMatrix4(_m4.compose(_p, _q, _s));
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    _c.set(pc.cor ?? 0xffffff);
    for (let i = 0; i < P.count; i++) {
      pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i));
      uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); cor.push(_c.r, _c.g, _c.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  out.computeBoundingSphere();
  return out;
}
// peça em forma de tubo entre dois pontos (braço, perna, cano)
export function tubo(a, b, r1, r2, cor, seg = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  return { g: new THREE.CylinderGeometry(r2, r1, L, seg), cor, pos: A.add(B).multiplyScalar(0.5).toArray(), quat: new THREE.Quaternion().setFromUnitVectors(EIXO_Y, d.normalize()) };
}

// ---------------- Soldado-robô: corpo inteiro, em proporção de gente, com armadura, capacete de visor e fuzil de laser.
// "soldado" anda pelo caminho; "atirador" é o que fica escondido atrás das árvores grossas (armadura verde de mata).
const TIPOS = {
  soldado: { arm: 0x8794a2, arm2: 0xb4bec8, esc: 0x2a2e35, det: 0xe07a22, luz: 0xff6a2a },
  atirador: { arm: 0x6f8450, arm2: 0x98aa72, esc: 0x2a2f22, det: 0xc9b458, luz: 0xff4a3a },
  escudeiro: { arm: 0xd6dee8, arm2: 0xf2f6fa, esc: 0x2a3038, det: 0x2f8fe6, luz: 0x49c8ff },      // armadura branca de neve, com escudo de energia
};
const cacheSoldado = {};
let _matSoldado = null, _gMira = null, _mMira = null;
function geosSoldado(tipo) {
  if (cacheSoldado[tipo]) return cacheSoldado[tipo];
  const C = TIPOS[tipo], aco = 0x3a4048;
  const corpo = [
    { g: caixaRedonda(0.38, 0.2, 0.25, 0.06), cor: C.arm, pos: [0, 0.98, 0] },
    { g: cil(0.17, 0.17, 0.05, 12), cor: C.esc, pos: [0, 1.08, 0], esc: [1, 1, 0.72] },
    { g: cil(0.14, 0.15, 0.2, 10), cor: C.esc, pos: [0, 1.17, 0], esc: [1, 1, 0.78] },
    { g: caixaRedonda(0.52, 0.38, 0.3, 0.1), cor: C.arm, pos: [0, 1.43, 0] },
    { g: caixaRedonda(0.36, 0.16, 0.06, 0.025), cor: C.arm2, pos: [0, 1.5, -0.14] },
    { g: caixaRedonda(0.3, 0.09, 0.05, 0.02), cor: C.det, pos: [0, 1.33, -0.135] },
    { g: caixaRedonda(0.05, 0.3, 0.02, 0.008), cor: C.det, pos: [0.19, 1.44, -0.152] },
    { g: caixaRedonda(0.3, 0.32, 0.13, 0.04), cor: aco, pos: [0, 1.43, 0.19] },                      // mochila de bateria
    { g: cil(0.045, 0.045, 0.26, 8), cor: C.det, pos: [-0.08, 1.45, 0.27] },
    { g: cil(0.045, 0.045, 0.26, 8), cor: C.esc, pos: [0.08, 1.45, 0.27] },
    { g: esf(0.15, 12), cor: C.arm2, pos: [0.33, 1.57, 0], esc: [1.05, 0.85, 1.12] },                 // ombreiras
    { g: esf(0.15, 12), cor: C.arm2, pos: [-0.33, 1.57, 0], esc: [1.05, 0.85, 1.12] },
    { g: caixaRedonda(0.05, 0.03, 0.26, 0.01), cor: C.det, pos: [0.36, 1.66, 0] }, { g: caixaRedonda(0.05, 0.03, 0.26, 0.01), cor: C.det, pos: [-0.36, 1.66, 0] },
    { g: cil(0.05, 0.06, 0.1, 8), cor: C.esc, pos: [0, 1.66, 0] },
    { g: esf(0.145, 14), cor: C.arm, pos: [0, 1.8, 0], esc: [1, 1.1, 1.12] },                         // capacete
    { g: caixaRedonda(0.05, 0.2, 0.27, 0.02), cor: C.det, pos: [0, 1.86, 0.012] },
    { g: caixaRedonda(0.17, 0.1, 0.1, 0.03), cor: C.esc, pos: [0, 1.725, -0.085] },
    { g: cil(0.045, 0.045, 0.04, 10), cor: C.esc, pos: [0.14, 1.79, 0], rot: [0, 0, Math.PI / 2] },
    { g: cil(0.045, 0.045, 0.04, 10), cor: C.esc, pos: [-0.14, 1.79, 0], rot: [0, 0, Math.PI / 2] },
    { g: cil(0.006, 0.006, 0.22, 5), cor: C.esc, pos: [0.15, 1.93, 0.02] },
    // braços na pose de mira: a mão direita no punho do fuzil, a esquerda segurando o guarda-mão por baixo
    tubo([0.33, 1.55, 0], [0.35, 1.28, -0.05], 0.082, 0.07, C.arm),
    { g: esf(0.072, 8), cor: C.esc, pos: [0.35, 1.28, -0.05] },
    tubo([0.35, 1.28, -0.05], [0.13, 1.28, -0.29], 0.07, 0.06, C.arm2),
    { g: esf(0.055, 8), cor: C.esc, pos: [0.12, 1.275, -0.3] },
    tubo([-0.33, 1.55, 0], [-0.26, 1.3, -0.3], 0.082, 0.07, C.arm),
    { g: esf(0.072, 8), cor: C.esc, pos: [-0.26, 1.3, -0.3] },
    tubo([-0.26, 1.3, -0.3], [0.07, 1.3, -0.6], 0.07, 0.06, C.arm2),
    { g: esf(0.055, 8), cor: C.esc, pos: [0.08, 1.295, -0.61] },
    // fuzil de laser
    { g: caixaRedonda(0.07, 0.11, 0.5, 0.02), cor: aco, pos: [0.1, 1.345, -0.4] },
    { g: caixaRedonda(0.05, 0.09, 0.2, 0.02), cor: aco, pos: [0.12, 1.35, -0.06] },
    { g: caixaRedonda(0.04, 0.1, 0.05, 0.012), cor: C.esc, pos: [0.1, 1.27, -0.3] },
    { g: caixaRedonda(0.05, 0.12, 0.08, 0.015), cor: C.det, pos: [0.1, 1.26, -0.46] },
    { g: cil(0.022, 0.022, 0.34, 8), cor: 0x3a3f46, pos: [0.1, 1.36, -0.8], rot: [Math.PI / 2, 0, 0] },
    { g: cil(0.036, 0.036, 0.06, 10), cor: C.det, pos: [0.1, 1.36, -0.95], rot: [Math.PI / 2, 0, 0] },
    { g: caixaRedonda(0.03, 0.035, 0.16, 0.01), cor: C.esc, pos: [0.1, 1.42, -0.42] },
  ];
  const coxa = [
    tubo([0, 0, 0], [0, -0.42, 0], 0.115, 0.09, C.arm),
    { g: caixaRedonda(0.17, 0.28, 0.09, 0.035), cor: C.arm2, pos: [0, -0.2, -0.075] },
    { g: esf(0.095, 8), cor: C.esc, pos: [0, -0.44, 0] },
    { g: caixaRedonda(0.14, 0.1, 0.06, 0.025), cor: C.det, pos: [0, -0.44, -0.08] },
  ];
  const canela = [
    tubo([0, 0, 0], [0, -0.42, 0], 0.08, 0.065, C.esc),
    { g: caixaRedonda(0.16, 0.32, 0.14, 0.045), cor: C.arm, pos: [0, -0.2, -0.03] },
    { g: caixaRedonda(0.15, 0.1, 0.3, 0.04), cor: aco, pos: [0, -0.45, -0.05] },
  ];
  const luz = [
    { g: caixaRedonda(0.21, 0.055, 0.04, 0.015), pos: [0, 1.81, -0.148] },          // visor
    { g: esf(0.04, 8), pos: [0, 1.42, -0.155] },                                  // luz do peito
    { g: cil(0.024, 0.024, 0.02, 8), pos: [0.1, 1.36, -0.985], rot: [Math.PI / 2, 0, 0] },   // boca do fuzil
  ];
  return cacheSoldado[tipo] = { corpo: juntar(corpo), coxa: juntar(coxa), canela: juntar(canela), luz: juntar(luz) };
}
export function criarSoldado(tipo = 'soldado') {
  const G = geosSoldado(tipo), C = TIPOS[tipo];
  if (!_matSoldado) _matSoldado = pintar(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.55 }), 'chapas', 0.62, 0.95);
  const g = new THREE.Group(), f = new THREE.Group(); f.scale.setScalar(0.95); g.add(f);
  f.add(new THREE.Mesh(G.corpo, _matSoldado));
  const luzMat = new THREE.MeshBasicMaterial({ color: C.luz, fog: false });
  f.add(new THREE.Mesh(G.luz, luzMat));
  const perna = lado => {
    const q = new THREE.Group(); q.position.set(lado * 0.125, 0.93, 0);
    q.add(new THREE.Mesh(G.coxa, _matSoldado));
    const j = new THREE.Group(); j.position.y = -0.44; j.add(new THREE.Mesh(G.canela, _matSoldado)); q.add(j);
    f.add(q);
    return [q, j];
  };
  const [pernaE, joelhoE] = perna(-1), [pernaD, joelhoD] = perna(1);
  // linha vermelha da mira: aparece um instante antes do tiro, para dar tempo de sair da frente
  if (!_gMira) { _gMira = new THREE.CylinderGeometry(0.016, 0.016, 1, 5); _gMira.rotateX(Math.PI / 2); _gMira.translate(0, 0, 0.5); }
  if (!_mMira) _mMira = new THREE.MeshBasicMaterial({ color: 0xff2414, transparent: true, opacity: 0.8, fog: false, depthWrite: false });
  const mira = new THREE.Mesh(_gMira, _mMira); mira.position.set(0.1, 1.36, -0.99); mira.visible = false; mira.frustumCulled = false; mira.castShadow = false;
  f.add(mira);
  g.userData = { fig: f, pernaE, pernaD, joelhoE, joelhoD, luzMat, corLuz: C.luz, mira, boca: new THREE.Vector3(0.1, 1.36, -1.0) };
  if (tipo === 'escudeiro') { const e = criarEscudoEnergia(); e.position.set(-0.06, 1.28, -0.66); f.add(e); g.userData.escudo = e; }
  return g;
}

// tiro de laser dos soldados: um traço curto e brilhante, lento o bastante para dar para ver e desviar
let _gTiro = null, _mTiro = null, _mTiroHalo = null;
export function criarTiroLaser() {
  if (!_gTiro) { _gTiro = new THREE.CapsuleGeometry(0.05, 0.55, 3, 6); _gTiro.rotateX(Math.PI / 2); }
  if (!_mTiro) {
    _mTiro = new THREE.MeshBasicMaterial({ color: 0xfff0d8, fog: false });
    _mTiroHalo = new THREE.MeshBasicMaterial({ color: 0xff4a1e, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  }
  const g = new THREE.Group();
  const halo = new THREE.Mesh(_gTiro, _mTiroHalo); halo.scale.set(1.9, 1.9, 1.2);
  g.add(new THREE.Mesh(_gTiro, _mTiro), halo);
  return g;
}

// ---------------- Chefe da fase 3: Caixa de Som Gigante (camisa branca, gravata vermelha, cabeça e ombros de caixa de som)
function altoFalante(raio, mBorda, mCone, mAnel) {
  // o lado +z é a frente: o fundo do cone encosta no painel e a boca larga fica para fora, com o aro de metal
  const g = new THREE.Group(), mov = new THREE.Group(), fundo = raio * 0.42;
  const aro = new THREE.Mesh(new THREE.TorusGeometry(raio, raio * 0.09, 8, 28), mBorda); aro.position.z = fundo;
  const lateral = new THREE.Mesh(new THREE.CylinderGeometry(raio * 1.04, raio * 1.04, fundo, 24, 1, true), mBorda);
  lateral.rotation.x = Math.PI / 2; lateral.position.z = fundo / 2;
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(raio * 0.96, raio * 0.3, fundo, 24, 1, true), mCone);
  cone.rotation.x = Math.PI / 2; cone.position.z = fundo / 2;
  const calota = new THREE.Mesh(esf(raio * 0.32, 14), mCone); calota.position.z = raio * 0.06; calota.scale.z = 0.6;
  const anel = new THREE.Mesh(new THREE.TorusGeometry(raio * 0.7, raio * 0.05, 6, 28), mAnel); anel.position.z = raio * 0.3;
  mov.add(cone, calota);
  g.add(aro, lateral, mov, anel);
  return { g, mov };
}
export function criarCaixaSomGigante() {
  const g = new THREE.Group(), corpo = new THREE.Group(); g.add(corpo);
  const mCamisa = new THREE.MeshStandardMaterial({ color: 0xe6e3da, roughness: 0.88, metalness: 0, map: tex.trama ? tex.trama() : null });
  const mCalca = mat(0x1b1d22, { rugosidade: 0.86, metal: 0.05 });
  const mSapato = mat(0x0c0c0e, { rugosidade: 0.3, metal: 0.3 });
  const mMetal = mat(0x30343b, { metal: 0.75, rugosidade: 0.38 });
  const mBorda = mat(0x9299a2, { metal: 0.9, rugosidade: 0.25 });
  const mCaixa = mat(0x15161a, { rugosidade: 0.62, metal: 0.15 });
  const mFrente = mat(0x202228, { rugosidade: 0.8, metal: 0.1 });
  const mCone = new THREE.MeshStandardMaterial({ color: 0x2c2e33, roughness: 0.92, metalness: 0.05, side: THREE.DoubleSide });
  const mGravata = mat(0xc4181d, { rugosidade: 0.55, metal: 0.1 });
  const anelMat = new THREE.MeshBasicMaterial({ color: 0x3a1c0a, fog: false });
  const cones = [];
  const falante = (pai, r, x, y, z) => { const a = altoFalante(r, mBorda, mCone, anelMat); a.g.position.set(x, y, z); a.g.rotation.y = Math.PI; pai.add(a.g); cones.push(a.mov); return a; };

  // pernas (calça social escura e sapato)
  const perna = lado => {
    const q = new THREE.Group(); q.position.set(lado * 0.55, 2.72, 0);
    q.add(malha(cap(0.37, 0.85, 10), mCalca, 0, -0.68, 0), malha(cap(0.31, 0.9, 10), mCalca, 0, -1.78, 0),
      malha(caixaRedonda(0.64, 0.36, 1.12, 0.13), mSapato, 0, -2.52, -0.2));
    corpo.add(q); return q;
  };
  const pernaE = perna(-1), pernaD = perna(1);
  corpo.add(malha(caixaRedonda(1.62, 0.62, 0.96, 0.2), mCalca, 0, 2.86, 0), malha(caixaRedonda(1.66, 0.17, 1.0, 0.05), mSapato, 0, 3.13, 0),
    malha(caixaRedonda(0.3, 0.2, 0.06, 0.03), mBorda, 0, 3.13, -0.51));
  // tronco: camisa branca, colarinho e gravata vermelha
  corpo.add(malha(caixaRedonda(2.1, 1.9, 1.1, 0.3), mCamisa, 0, 4.12, 0));
  const lamina = malha(new THREE.CylinderGeometry(0.2, 0.13, 1.25, 4), mGravata, 0, 4.22, -0.57); lamina.rotation.y = Math.PI / 4; lamina.scale.z = 0.2;
  const ponta = malha(new THREE.ConeGeometry(0.13, 0.2, 4), mGravata, 0, 3.5, -0.57); ponta.rotation.set(Math.PI, Math.PI / 4, 0); ponta.scale.z = 0.2;
  corpo.add(lamina, ponta, malha(caixaRedonda(0.24, 0.2, 0.12, 0.05), mGravata, 0, 4.9, -0.56));
  for (const lado of [-1, 1]) { const col = malha(caixaRedonda(0.42, 0.2, 0.08, 0.03), mCamisa, lado * 0.26, 4.98, -0.53); col.rotation.z = lado * 0.5; corpo.add(col); }
  corpo.add(malha(cil(0.3, 0.36, 0.4, 12), mMetal, 0, 5.22, 0));
  // caixas de som nos ombros
  const ombro = lado => { const o = new THREE.Group(); o.position.set(lado * 1.38, 5.08, 0); o.add(malha(caixaRedonda(0.9, 0.9, 0.84, 0.08), mCaixa)); falante(o, 0.33, 0, 0, -0.43); corpo.add(o); return o; };
  ombro(-1); ombro(1);
  // braços: manga da camisa, antebraço e punho de metal
  const braco = lado => {
    const b = new THREE.Group(); b.position.set(lado * 1.34, 4.68, 0);
    b.add(malha(cap(0.31, 0.85, 10), mCamisa, 0, -0.72, 0), malha(cil(0.35, 0.35, 0.16, 12), mCamisa, 0, -1.28, 0), malha(esf(0.3, 10), mMetal, 0, -1.36, 0),
      malha(cap(0.27, 0.8, 10), mMetal, 0, -1.95, 0), maoRobo(0.82, lado, mMetal, mBorda).translateY(-2.32), malha(cil(0.33, 0.33, 0.14, 14), mAmareloAviso(), 0, -2.3, 0));
    corpo.add(b); return b;
  };
  const bracoE = braco(-1), bracoD = braco(1);
  // toco do ombro (aparece quando o braço cai) com os fios para fora
  const toco = new THREE.Group(); toco.position.set(-1.34, 4.5, 0); toco.visible = false;
  toco.add(malha(cil(0.3, 0.22, 0.3, 10), mMetal));
  for (let i = 0; i < 4; i++) { const fio = malha(cil(0.03, 0.03, 0.5, 5), mSapato, Math.cos(i * 1.6) * 0.14, -0.35, Math.sin(i * 1.6) * 0.14); fio.rotation.set(Math.sin(i) * 0.6, 0, Math.cos(i * 2) * 0.6); toco.add(fio); }
  corpo.add(toco);
  // cabeça: uma caixa de som inteira, com o falante grande e o pequeno
  const cabeca = new THREE.Group(); cabeca.position.set(0, 5.42, 0);
  cabeca.add(malha(caixaRedonda(1.7, 1.9, 1.25, 0.1), mCaixa, 0, 0.95, 0), malha(caixaRedonda(1.5, 1.7, 0.06, 0.02), mFrente, 0, 0.95, -0.62));
  falante(cabeca, 0.58, 0, 0.7, -0.67); falante(cabeca, 0.24, 0, 1.5, -0.67);
  for (const sx of [-1, 1]) for (const sy of [0.08, 1.82]) cabeca.add(malha(caixaRedonda(0.2, 0.2, 0.2, 0.05), mBorda, sx * 0.78, sy, -0.55));
  for (const sx of [-1, 1]) { const alca = malha(new THREE.TorusGeometry(0.2, 0.04, 6, 14, Math.PI), mBorda, sx * 0.86, 1.0, 0); alca.rotation.set(0, Math.PI / 2, -Math.PI / 2 * sx); cabeca.add(alca); }
  for (const lado of [-1, 1]) { const b = botaoLado(0.2, lado, mBorda, mAmareloAviso()); b.position.set(lado * 0.88, 0.45, 0); cabeca.add(b); }
  corpo.add(cabeca);
  g.scale.setScalar(1.1);
  g.userData = { corpo, pernaE, pernaD, bracoE, bracoD, toco, cabeca, cones, anelMat };
  return g;
}

// ---------------- Onda sonora: um anel que cresce pelo chão, com duas aberturas por onde dá para passar
const cacheOnda = {};
export function geoOnda(abertura) {
  const chave = abertura.toFixed(2);
  if (cacheOnda[chave]) return cacheOnda[chave];
  const pos = [], arco = Math.PI - abertura;
  for (const centro of [0, Math.PI]) {
    const parede = new THREE.CylinderGeometry(1, 1, 1.15, 22, 1, true, centro - arco / 2, arco).toNonIndexed(); parede.translate(0, 0.575, 0);
    const faixa = new THREE.RingGeometry(0.9, 1, 22, 1, centro - arco / 2 - Math.PI / 2, arco).toNonIndexed(); faixa.rotateX(-Math.PI / 2); faixa.translate(0, 0.06, 0);
    for (const gg of [parede, faixa]) { const P = gg.attributes.position; for (let i = 0; i < P.count; i++) pos.push(P.getX(i), P.getY(i), P.getZ(i)); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeBoundingSphere();
  return cacheOnda[chave] = g;
}
export function materialOnda() {
  return new THREE.MeshBasicMaterial({ color: 0xffa23c, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
}

// ---------------- Fio elétrico solto no chão (o cabo do braço que caiu): cabo preto, clarão azul e faíscas correndo
export function criarFio(ax, az, bx, bz) {
  const g = new THREE.Group();
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
  const pts = [];
  for (let i = 0; i <= 10; i++) { const k = i / 10, w = (i === 0 || i === 10) ? 0 : Math.sin(i * 2.4) * 0.3; pts.push(new THREE.Vector3(ax + dx * k + nx * w, 0.08, az + dz * k + nz * w)); }
  const curva = new THREE.CatmullRomCurve3(pts);
  const cabo = new THREE.Mesh(new THREE.TubeGeometry(curva, 40, 0.075, 6), mat(0x0d0d0f, { rugosidade: 0.6, metal: 0.1 }));
  cabo.castShadow = true;
  const clarao = new THREE.Mesh(new THREE.PlaneGeometry(L + 1.2, 1.9), new THREE.MeshBasicMaterial({ color: 0x3fb4ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  clarao.rotation.x = -Math.PI / 2; clarao.rotation.z = -Math.atan2(dz, dx); clarao.position.set((ax + bx) / 2, 0.05, (az + bz) / 2);
  const N = 30, raioGeo = new THREE.BufferGeometry();
  raioGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((N + 1) * 3), 3));
  const raios = [new THREE.Line(raioGeo, new THREE.LineBasicMaterial({ color: 0xdff4ff, fog: false })), new THREE.Line(raioGeo, new THREE.LineBasicMaterial({ color: 0x66c8ff, fog: false }))];
  raios[1].position.y = 0.06; raios.forEach(r => { r.frustumCulled = false; });
  const mFaisca = new THREE.MeshBasicMaterial({ color: 0xeaf8ff, fog: false });
  const faiscas = []; for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), mFaisca); faiscas.push(f); g.add(f); }
  g.add(cabo, clarao, ...raios);
  let t = 0;
  g.userData = {
    clarao,
    atualizar(dt) {
      t -= dt;
      clarao.material.opacity = 0.16 + Math.random() * 0.14;
      if (t > 0) return;
      t = 0.045;
      const P = raioGeo.attributes.position;
      for (let i = 0; i <= N; i++) {
        const p = curva.getPoint(i / N), w = (Math.random() - 0.5) * 0.5;
        P.setXYZ(i, p.x + nx * w, 0.12 + Math.random() * (i % 3 === 0 ? 0.6 : 0.22), p.z + nz * w);
      }
      P.needsUpdate = true;
      for (const f of faiscas) { const p = curva.getPoint(Math.random()); f.position.set(p.x, 0.15 + Math.random() * 0.5, p.z); f.rotation.set(Math.random() * 6, Math.random() * 6, 0); f.scale.setScalar(0.5 + Math.random()); }
    },
  };
  return g;
}
