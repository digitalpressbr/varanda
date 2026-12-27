// Modelos da fase 5 (próprios, feitos com formas geométricas): escudo de energia do robô de escudo e o chefe
// TV Man Espadachim (armadura escura, luz roxa, cabeça de TV, dois lasers nos ombros e uma espada grande).
import * as THREE from 'three';
import { mat, caixaRedonda, texturaChiado, mAmareloAviso, botaoLado, parafusos, respiro } from './modelos.js';

const cap = (r, c, s = 10) => new THREE.CapsuleGeometry(r, c, 4, s);
const cil = (r1, r2, h, s = 12) => new THREE.CylinderGeometry(r1, r2, h, s);
const esf = (r, s = 12) => new THREE.SphereGeometry(r, s, Math.max(6, s * 0.75 | 0));
function malha(geo, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; }

// ---------------- escudo de energia do robô de escudo: placa de seis lados, azul e meio transparente, com aro
let _gPlaca = null, _gAro = null;
export function criarEscudoEnergia() {
  if (!_gPlaca) { _gPlaca = new THREE.CircleGeometry(0.74, 6); _gAro = new THREE.RingGeometry(0.7, 0.78, 6); }
  const g = new THREE.Group();
  const placaMat = new THREE.MeshBasicMaterial({ color: 0x49b8ff, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const aroMat = new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const placa = new THREE.Mesh(_gPlaca, placaMat), aro = new THREE.Mesh(_gAro, aroMat);
  placa.castShadow = aro.castShadow = false;
  // gerador no meio (a peça que o robô segura)
  const miolo = malha(cil(0.09, 0.09, 0.05, 10), mat(0x2a3038, { metal: 0.7, rugosidade: 0.4 }), 0, 0, 0.02); miolo.rotation.x = Math.PI / 2;
  g.add(placa, aro, miolo);
  g.scale.set(1, 1.22, 1);
  g.userData = { placaMat, aroMat };
  return g;
}

// ---------------- chefe da fase 5: TV Man Espadachim
// O braço da espada gira no ombro (rotation.x levanta para a frente, rotation.z abre para o lado) e a espada gira na mão
// (rotation.x = ângulo da lâmina). Com tudo em zero, o braço fica caído e a lâmina aponta para a frente.
export function criarTVManEspadachim() {
  const E = 1.35;
  const corpo = new THREE.Group(), fig = new THREE.Group(); corpo.add(fig); fig.scale.setScalar(E);
  const mArm = mat(0x17181d, { metal: 0.75, rugosidade: 0.38 });          // armadura escura
  const mArm2 = mat(0x2b2d36, { metal: 0.8, rugosidade: 0.3 });           // placas mais claras
  const mJunta = mat(0x0c0c10, { metal: 0.4, rugosidade: 0.6 });
  const mAco = mat(0x9aa3ae, { metal: 0.95, rugosidade: 0.2 });
  const luzMat = new THREE.MeshBasicMaterial({ color: 0xb04cff, fog: false });

  const perna = lado => {
    const q = new THREE.Group(); q.position.set(lado * 0.32, 1.45, 0);
    q.add(malha(cap(0.2, 0.4), mJunta, 0, -0.36, 0), malha(caixaRedonda(0.36, 0.5, 0.34, 0.08), mArm, 0, -0.34, -0.06),      // coxa com placa
      malha(esf(0.18, 10), mArm2, 0, -0.72, -0.04), malha(cap(0.16, 0.44), mJunta, 0, -1.06, 0),
      malha(caixaRedonda(0.32, 0.56, 0.3, 0.07), mArm, 0, -1.04, -0.07),                                                     // caneleira
      malha(new THREE.BoxGeometry(0.06, 0.4, 0.02), luzMat, 0, -1.04, -0.225),
      malha(caixaRedonda(0.34, 0.2, 0.6, 0.07), mArm2, 0, -1.36, -0.1));                                                     // bota
    fig.add(q); return q;
  };
  const pernaE = perna(-1), pernaD = perna(1);

  const tronco = new THREE.Group(); tronco.position.y = 1.45; fig.add(tronco);
  tronco.add(malha(caixaRedonda(0.86, 0.32, 0.5, 0.1), mJunta, 0, 0.08, 0),
    malha(caixaRedonda(0.92, 0.12, 0.56, 0.04), mArm2, 0, 0.26, 0),                    // cinto
    malha(caixaRedonda(0.8, 0.5, 0.5, 0.12), mJunta, 0, 0.56, 0),                      // barriga
    malha(caixaRedonda(1.16, 0.74, 0.64, 0.18), mArm, 0, 1.08, 0));                    // peitoral
  // placas da saia da armadura (frente e lados)
  for (const [x, z, ry] of [[0, -0.27, 0], [-0.4, -0.12, 0.7], [0.4, -0.12, -0.7], [-0.47, 0.14, 1.57], [0.47, 0.14, -1.57]]) {
    const p = malha(caixaRedonda(0.34, 0.52, 0.06, 0.03), mArm2, x, -0.1, z); p.rotation.y = ry; p.rotation.x = 0.12; tronco.add(p);
  }
  // luz roxa no peito: um V e o núcleo
  for (const lado of [-1, 1]) { const v = malha(new THREE.BoxGeometry(0.07, 0.62, 0.03), luzMat, lado * 0.2, 1.1, -0.325); v.rotation.z = lado * 0.42; tronco.add(v); }
  tronco.add(malha(cil(0.1, 0.1, 0.04, 12), luzMat, 0, 0.72, -0.26).rotateX(Math.PI / 2));
  // gola e pescoço
  tronco.add(malha(cil(0.3, 0.36, 0.18, 14), mArm2, 0, 1.52, 0), malha(cil(0.14, 0.14, 0.2, 10), mJunta, 0, 1.66, 0));

  // ombreiras grandes com ponta e, em cima de cada uma, o emissor de laser
  const emissorMat = new THREE.MeshBasicMaterial({ color: 0x7a1a12, fog: false });
  const bocas = [];
  for (const lado of [-1, 1]) {
    const o = new THREE.Group(); o.position.set(lado * 0.78, 1.36, 0);
    const casca = malha(esf(0.36, 14), mArm2, 0, 0, 0); casca.scale.set(1.15, 0.8, 1.2);
    const ponta = malha(new THREE.ConeGeometry(0.11, 0.4, 8), mAco, lado * 0.3, 0.16, 0); ponta.rotation.z = -lado * 1.0;
    const base = malha(cil(0.15, 0.18, 0.12, 12), mJunta, 0, 0.3, 0.02);
    const cano = malha(cil(0.07, 0.09, 0.52, 10), mArm, 0, 0.42, -0.2); cano.rotation.x = Math.PI / 2;
    const anel = malha(cil(0.1, 0.1, 0.06, 10), mAco, 0, 0.42, -0.3); anel.rotation.x = Math.PI / 2;
    const boca = malha(cil(0.085, 0.085, 0.05, 10), emissorMat, 0, 0.42, -0.47); boca.rotation.x = Math.PI / 2;
    o.add(casca, ponta, base, cano, anel, boca, malha(new THREE.BoxGeometry(0.1, 0.12, 0.2), mJunta, 0, 0.42, 0.14));
    tronco.add(o);
    bocas.push(new THREE.Vector3(lado * 0.78, 1.45 + 1.36 + 0.42, -0.52).multiplyScalar(E));
  }

  // detalhes no padrão da capa: placas amarelas, respiros e parafusos
  tronco.add(malha(caixaRedonda(0.4, 0.1, 0.06, 0.02, 2), mAmareloAviso(), 0, 0.5, -0.3));
  for (const lado of [-1, 1]) { const r = respiro(0.08, mArm2, mJunta); r.position.set(lado * 0.42, 0.84, -0.33); tronco.add(r); const bt = botaoLado(0.14, lado, mArm, mAmareloAviso()); bt.position.set(lado * 1.13, 1.32, -0.12); tronco.add(bt); }

  // cabeça: TV de armadura, tela roxa com chiado e olhos bravos
  const cabeca = new THREE.Group(); cabeca.position.set(0, 2.16, 0.02); tronco.add(cabeca);
  cabeca.add(malha(caixaRedonda(1.08, 0.8, 0.7, 0.09), mArm), malha(caixaRedonda(1.14, 0.1, 0.74, 0.04), mArm2, 0, 0.4, 0),
    malha(caixaRedonda(0.94, 0.66, 0.06, 0.03), mJunta, 0, -0.02, -0.34));
  const chiado = texturaChiado().clone(); chiado.needsUpdate = true;
  const telaMat = new THREE.MeshBasicMaterial({ map: chiado, color: 0xb45cff, fog: false });
  const tela = malha(new THREE.PlaneGeometry(0.84, 0.56), telaMat, 0, -0.02, -0.375); tela.rotation.y = Math.PI; cabeca.add(tela);
  const olhoMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  for (const lado of [-1, 1]) { const ol = malha(new THREE.BoxGeometry(0.22, 0.07, 0.02), olhoMat, lado * 0.2, 0.06, -0.382); ol.rotation.z = lado * 0.38; cabeca.add(ol); }
  for (const lado of [-1, 1]) {                                     // chifres de metal, um de cada lado
    const ch = malha(new THREE.ConeGeometry(0.07, 0.46, 7), mAco, lado * 0.52, 0.56, 0.05); ch.rotation.z = -lado * 0.5; cabeca.add(ch);
  }
  for (const lado of [-1, 1]) { const b = botaoLado(0.13, lado, mArm2, mAmareloAviso()); b.position.set(lado * 0.57, 0, 0); cabeca.add(b); }
  cabeca.add(parafusos([[-0.48, 0.3, -0.35], [0.48, 0.3, -0.35], [-0.48, -0.34, -0.35], [0.48, -0.34, -0.35]], 0.026, mAco));
  cabeca.add(malha(caixaRedonda(0.5, 0.36, 0.26, 0.08), mArm, 0, 0, 0.42));      // tubo de imagem atrás

  const braco = (lado, comEspada) => {
    const b = new THREE.Group(); b.position.set(lado * 0.78, 1.3, 0);
    b.add(malha(cap(0.16, 0.4), mJunta, 0, -0.38, 0), malha(caixaRedonda(0.3, 0.44, 0.3, 0.08), mArm, 0, -0.36, 0),
      malha(esf(0.14, 10), mArm2, 0, -0.7, 0), malha(cap(0.13, 0.36), mJunta, 0, -1.0, 0),
      malha(caixaRedonda(0.3, 0.42, 0.3, 0.07), mArm2, 0, -1.0, 0),                                                          // braçadeira
      malha(new THREE.BoxGeometry(0.31, 0.05, 0.31), luzMat, 0, -0.8, 0),
      malha(caixaRedonda(0.24, 0.26, 0.26, 0.07), mArm, 0, -1.36, 0));                                                       // mão fechada
    tronco.add(b); return b;
  };
  const bracoE = braco(-1), bracoD = braco(1);

  // espada grande: cabo na mão, guarda larga e lâmina de aço escuro com o fio de luz
  const espada = new THREE.Group(); espada.position.set(0, -1.36, 0); bracoD.add(espada);
  const laminaMat = new THREE.MeshBasicMaterial({ color: 0xb04cff, fog: false });
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xb04cff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const mLamina = mat(0x3b3f4a, { metal: 0.95, rugosidade: 0.18 });
  const cabo = malha(cil(0.055, 0.055, 0.62, 10), mJunta, 0, 0, 0.02); cabo.rotation.x = Math.PI / 2;
  const pomo = malha(esf(0.09, 10), mAco, 0, 0, 0.36);
  const guarda = malha(caixaRedonda(0.14, 0.78, 0.12, 0.04), mArm2, 0, 0, -0.32);
  const joia = malha(esf(0.075, 10), laminaMat, 0, 0, -0.33); joia.scale.set(1.6, 1, 1);
  const L = 2.35;
  const lamina = malha(new THREE.BoxGeometry(0.05, 0.34, L), mLamina, 0, 0, -0.38 - L / 2);
  const fioC = malha(new THREE.BoxGeometry(0.058, 0.05, L), laminaMat, 0, 0.17, -0.38 - L / 2);
  const fioB = malha(new THREE.BoxGeometry(0.058, 0.05, L), laminaMat, 0, -0.17, -0.38 - L / 2);
  const veio = malha(new THREE.BoxGeometry(0.062, 0.04, L * 0.86), laminaMat, 0, 0, -0.38 - L * 0.46);
  const ponta = malha(new THREE.ConeGeometry(0.19, 0.42, 4), mLamina, 0, 0, -0.38 - L - 0.2); ponta.rotation.x = -Math.PI / 2; ponta.scale.set(0.16, 1, 1);
  const halo = malha(new THREE.PlaneGeometry(L + 0.5, 0.62), haloMat, 0, 0, -0.38 - L / 2); halo.rotation.y = Math.PI / 2;
  espada.add(cabo, pomo, guarda, joia, lamina, fioC, fioB, veio, ponta, halo);

  // escudo da defesa: aparece na frente do peito quando ele se defende (azul, bem visível)
  const escudoMat = new THREE.MeshBasicMaterial({ color: 0x4ab8ff, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const escudo = new THREE.Group(); escudo.position.set(0, 2.7, -1.15);
  escudo.add(new THREE.Mesh(new THREE.CircleGeometry(1.75, 6), escudoMat), new THREE.Mesh(new THREE.RingGeometry(1.66, 1.82, 6), new THREE.MeshBasicMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, fog: false })),
    new THREE.Mesh(new THREE.RingGeometry(0.86, 0.94, 6), escudoMat));
  escudo.visible = false; fig.add(escudo);

  // rastro da espada girando: anel de luz na altura da lâmina (fica fora da escala do corpo: o raio é em metros)
  const rastroMat = new THREE.MeshBasicMaterial({ color: 0xff4a8a, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const rastro = new THREE.Mesh(new THREE.RingGeometry(0.62, 1, 44), rastroMat); rastro.rotation.x = -Math.PI / 2; rastro.position.y = 1.9; rastro.visible = false; corpo.add(rastro);

  corpo.traverse(n => { if (n.isMesh && !n.material.isMeshBasicMaterial) { n.castShadow = true; n.receiveShadow = true; } });
  corpo.userData = { fig, tronco, pernaE, pernaD, bracoE, bracoD, espada, cabeca, luzMat, laminaMat, haloMat, telaMat, chiado, olhoMat, emissorMat, bocas, escudo, escudoMat, rastro, rastroMat, escala: E };
  return corpo;
}
