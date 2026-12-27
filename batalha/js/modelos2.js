// Modelos da fase 2 (próprios, feitos com formas geométricas): robô-serra, Cameraman na Privada e desentupidor.
import * as THREE from 'three';
import { mat, caixaRedonda, CORES } from './modelos.js';
import { tex } from './texturas.js';

function malha(geo, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; }
const cap = (r, c, s = 6) => new THREE.CapsuleGeometry(r, c, 3, s);
const cil = (r1, r2, h, s = 12) => new THREE.CylinderGeometry(r1, r2, h, s);
const esf = (r, s = 12) => new THREE.SphereGeometry(r, s, Math.max(6, s * 0.75 | 0));

// ---------------- Inimigo pequeno da fase 2: robô-serra (disco de serra voador com um olho de câmera)
let _gSerra = null;
function discoSerra() {
  if (_gSerra) return _gSerra;
  const N = 16, R = 0.66, r = 0.53, sh = new THREE.Shape();
  for (let i = 0; i < N; i++) {
    const a0 = i / N * Math.PI * 2, a1 = (i + 0.6) / N * Math.PI * 2;
    if (i === 0) sh.moveTo(Math.cos(a0) * R, Math.sin(a0) * R); else sh.lineTo(Math.cos(a0) * R, Math.sin(a0) * R);
    sh.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: false });
  g.translate(0, 0, -0.0175); g.rotateX(Math.PI / 2);
  _gSerra = g;
  return g;
}
export function criarSerra() {
  const g = new THREE.Group();
  const mMetal = mat(0x24272d, { metal: 0.55, rugosidade: 0.4 });
  const mAco = mat(0x8b939c, { metal: 0.85, rugosidade: 0.35 });
  const disco = malha(discoSerra(), mAco);                                               // serra que gira
  const miolo = malha(cil(0.3, 0.34, 0.09, 16), mat(0x8a1f1f, { metal: 0.5, rugosidade: 0.4 }));
  const cupula = malha(esf(0.3, 14), mMetal, 0, 0.06, 0); cupula.scale.y = 0.62;         // corpo em cima do disco
  const barriga = malha(esf(0.24, 12), mMetal, 0, -0.07, 0); barriga.scale.y = 0.55;
  const lente = malha(cil(0.085, 0.1, 0.16, 14), mat(0x101216, { metal: 0.7, rugosidade: 0.25 }), 0, 0.08, -0.27); lente.rotation.x = Math.PI / 2;
  const olhoMat = new THREE.MeshBasicMaterial({ color: 0xff3030 });
  const olho = malha(cil(0.06, 0.06, 0.02, 12), olhoMat, 0, 0.08, -0.355); olho.rotation.x = Math.PI / 2;
  const jato = malha(cil(0.11, 0.03, 0.2, 10), mat(CORES.laranja, { brilho: true, transparente: true, opacidade: 0.85 }), 0, -0.27, 0); jato.rotation.x = Math.PI;
  const antena = malha(cil(0.012, 0.012, 0.2, 5), mMetal, 0.1, 0.32, 0.05);
  const ponta = malha(esf(0.03, 6), mat(CORES.vermelho, { brilho: true }), 0.1, 0.43, 0.05);
  g.add(disco, miolo, cupula, barriga, lente, olho, jato, antena, ponta);
  g.userData = { disco, olhoMat };
  return g;
}

// ---------------- Desentupidor com espinhos (o que o chefe da fase 2 lança). Voa com a ventosa para a frente (-z).
let _gVentosa = null;
export function criarDesentupidor() {
  const g = new THREE.Group();
  const cabo = malha(cil(0.035, 0.035, 0.95, 8), new THREE.MeshStandardMaterial({ map: tex.madeira(), color: 0xd9b27a, roughness: 0.8 }), 0, 0, 0.3); cabo.rotation.x = Math.PI / 2;
  if (!_gVentosa) {
    _gVentosa = new THREE.LatheGeometry([[0.045, 0], [0.11, 0.04], [0.2, 0.15], [0.27, 0.32], [0.3, 0.34]].map(p => new THREE.Vector2(p[0], p[1])), 16);
    _gVentosa.rotateX(-Math.PI / 2);
  }
  const ventosa = malha(_gVentosa, new THREE.MeshStandardMaterial({ color: 0xc92a1e, roughness: 0.55, metalness: 0, side: THREE.DoubleSide }), 0, 0, -0.17);
  g.add(cabo, ventosa);
  const mEsp = mat(0xd8dde2, { metal: 0.9, rugosidade: 0.25 });
  for (let i = 0; i < 6; i++) {                                                           // espinhos de aço na borda da ventosa
    const a = i / 6 * Math.PI * 2, e = malha(new THREE.ConeGeometry(0.035, 0.2, 6), mEsp, Math.cos(a) * 0.27, Math.sin(a) * 0.27, -0.58);
    e.rotation.x = -Math.PI / 2; g.add(e);
  }
  return g;
}

// ---------------- Chefe da fase 2: Cameraman na Privada
// Robô de cabeça de câmera sentado numa privada voadora (louça branca, caixa acoplada, jatos embaixo e dos lados).
// Visual cômico e mecânico: parafusos, cintas de aço e faixas de aviso. Em cada mão, um desentupidor com espinhos.
// braço passando ao lado do vaso: abre para fora, para o desentupidor e a mão não entrarem na louça nem nas pernas
export function abrirBracoPrivada(b, lado) { const a = b.rotation.x, k = a > -0.1 ? Math.min(1, Math.max(0, 0.9 - a) * 1.9) : a > -1.5 ? 1 : Math.max(0.68, 1 - (-1.5 - a) * 0.5); b.rotation.z = lado * (0.12 + 1.2 * k); }
export function criarCameramanPrivada() {
  const g = new THREE.Group();
  const corpo = new THREE.Group(); g.add(corpo);
  const mLouca = new THREE.MeshStandardMaterial({ color: 0xf2f1ea, roughness: 0.16, metalness: 0.05 });
  const mLouca2 = new THREE.MeshStandardMaterial({ color: 0xdcdad0, roughness: 0.3, metalness: 0.05 });
  const mFerro = mat(0x24262b, { metal: 0.6, rugosidade: 0.4 });
  const mAco = mat(0x9aa1a9, { metal: 0.85, rugosidade: 0.3 });
  const mTerno = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x3b4152).multiplyScalar(7.5), map: tex.tecido(), metalness: 0, roughness: 0.92 });
  const mJato = mat(0x6ad4ff, { brilho: true, transparente: true, opacidade: 0.85 });
  const mAviso = mat(0xf2c21c, { metal: 0.1, rugosidade: 0.6 });

  // vaso de louça (perfil torneado, um pouco comprido para a frente)
  const perfil = [[0.3, 0], [0.5, 0.06], [0.62, 0.3], [0.7, 0.62], [0.84, 0.95], [0.92, 1.12], [0.95, 1.2], [0.86, 1.22], [0.76, 1.12]].map(p => new THREE.Vector2(p[0], p[1]));
  const vaso = malha(new THREE.LatheGeometry(perfil, 24), mLouca, 0, 0.55, -0.1); vaso.scale.z = 1.22; vaso.material.side = THREE.DoubleSide; corpo.add(vaso);
  const assento = malha(new THREE.TorusGeometry(0.88, 0.085, 8, 28), mLouca2, 0, 1.8, -0.1); assento.rotation.x = Math.PI / 2; assento.scale.y = 1.22; corpo.add(assento);
  // caixa acoplada atrás, com tampa, botão de descarga e faixa de aviso
  corpo.add(malha(caixaRedonda(1.34, 1.05, 0.52, 0.1), mLouca, 0, 2.05, 1.0));
  const tampa = malha(caixaRedonda(1.44, 0.13, 0.62, 0.05), mLouca2, 0, 2.63, 1.0); corpo.add(tampa);
  corpo.add(malha(cil(0.09, 0.09, 0.06, 12), mAco, 0.35, 2.72, 1.0));
  corpo.add(malha(caixaRedonda(1.36, 0.14, 0.54, 0.03, 1), mAviso, 0, 1.72, 1.0));
  for (let i = 0; i < 5; i++) { const f = malha(caixaRedonda(0.1, 0.15, 0.56, 0.02, 1), mFerro, -0.52 + i * 0.26, 1.72, 1.0); f.rotation.z = 0.5; corpo.add(f); }
  // cintas de aço e parafusos segurando a louça
  const cinta = malha(new THREE.TorusGeometry(0.8, 0.045, 6, 28), mFerro, 0, 1.3, -0.1); cinta.rotation.x = Math.PI / 2; cinta.scale.y = 1.22; corpo.add(cinta);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; corpo.add(malha(esf(0.045, 6), mAco, Math.cos(a) * 0.84, 1.3, -0.1 + Math.sin(a) * 0.84 * 1.22)); }
  // base de ferro com o jato principal
  corpo.add(malha(cil(0.52, 0.66, 0.34, 18), mFerro, 0, 0.42, -0.1));
  const jatos = [];
  const jP = malha(cil(0.34, 0.05, 0.7, 14), mJato, 0, -0.1, -0.1); jP.rotation.x = Math.PI; corpo.add(jP); jatos.push(jP);
  // dois propulsores laterais em braços de ferro
  for (const lado of [-1, 1]) {
    const haste = malha(caixaRedonda(0.62, 0.12, 0.16, 0.04, 1), mFerro, lado * 1.08, 1.05, 0.1); corpo.add(haste);
    corpo.add(malha(cil(0.24, 0.2, 0.62, 14), mFerro, lado * 1.45, 1.05, 0.1));
    const aro = malha(new THREE.TorusGeometry(0.245, 0.03, 6, 16), mAviso, lado * 1.45, 1.3, 0.1); aro.rotation.x = Math.PI / 2; corpo.add(aro);
    const j = malha(cil(0.17, 0.03, 0.5, 12), mJato, lado * 1.45, 0.5, 0.1); j.rotation.x = Math.PI; corpo.add(j); jatos.push(j);
  }

  // robô sentado: tronco de terno, placa no peito e gravata vermelha
  const tronco = malha(cap(0.42, 0.55, 10), mTerno, 0, 2.3, -0.05); tronco.scale.z = 0.78; corpo.add(tronco);
  corpo.add(malha(caixaRedonda(0.62, 0.5, 0.16, 0.06), mFerro, 0, 2.42, -0.36));
  corpo.add(malha(caixaRedonda(0.1, 0.36, 0.04, 0.02, 1), mat(0xb02020), 0, 2.46, -0.455));
  const nucleo = malha(cil(0.08, 0.08, 0.03, 12), mat(CORES.vermelho, { brilho: true }), 0, 2.26, -0.455); nucleo.rotation.x = Math.PI / 2; corpo.add(nucleo);
  // pernas de quem está sentado: a coxa passa por cima do assento, o joelho fica para fora do vaso e a canela desce livre
  const canelas = [];
  for (const lado of [-1, 1]) {
    const coxa = malha(cap(0.15, 1.02, 12), mTerno, lado * 0.31, 2.055, -0.86); coxa.rotation.x = Math.PI / 2; corpo.add(coxa);
    const c = new THREE.Group(); c.position.set(lado * 0.31, 2.05, -1.52); corpo.add(c); canelas.push(c);
    const joelho = malha(cil(0.15, 0.15, 0.3, 16), mAco); joelho.rotation.z = Math.PI / 2;
    c.add(joelho, malha(cap(0.125, 0.6, 10), mTerno, 0, -0.45, 0), malha(cil(0.1, 0.1, 0.14, 12), mAco, 0, -0.88, 0), malha(caixaRedonda(0.27, 0.16, 0.5, 0.06), mFerro, 0, -0.98, -0.1));
  }
  corpo.add(malha(cil(0.11, 0.14, 0.2, 10), mFerro, 0, 2.98, -0.05));                    // pescoço

  // cabeça de câmera grande, com a lente vermelha (é o que avisa o ataque)
  const cabeca = new THREE.Group(); cabeca.position.set(0, 3.38, -0.08); corpo.add(cabeca);
  cabeca.add(malha(caixaRedonda(0.86, 0.6, 0.72, 0.1), mFerro));
  cabeca.add(malha(caixaRedonda(0.3, 0.14, 0.46, 0.04), mFerro, -0.12, 0.37, 0.04));    // alça de cima
  cabeca.add(malha(caixaRedonda(0.14, 0.3, 0.34, 0.04), mAco, 0.5, 0.02, 0.08));        // visor do lado
  const lente = malha(cil(0.24, 0.29, 0.4, 18), mat(0x111317, { metal: 0.6, rugosidade: 0.2 }), 0, 0, -0.52); lente.rotation.x = Math.PI / 2; cabeca.add(lente);
  const lenteMat = new THREE.MeshBasicMaterial({ color: 0xff5a3c });
  const vidro = malha(cil(0.19, 0.19, 0.03, 18), lenteMat, 0, 0, -0.73); vidro.rotation.x = Math.PI / 2; cabeca.add(vidro);
  cabeca.add(malha(new THREE.TorusGeometry(0.25, 0.03, 6, 22), mAco, 0, 0, -0.66));
  cabeca.add(malha(esf(0.05, 8), mat(CORES.vermelho, { brilho: true }), 0.3, 0.2, -0.37));
  cabeca.add(malha(cil(0.016, 0.016, 0.5, 5), mFerro, -0.3, 0.52, 0.2));

  // braços: giram no ombro para lançar; a mão segura o desentupidor de pé
  const braco = lado => {
    const b = new THREE.Group(); b.position.set(lado * 0.62, 2.72, -0.05);
    b.add(malha(esf(0.17, 10), mFerro));
    b.add(malha(cap(0.12, 0.5), mTerno, 0, -0.36, 0));
    const ante = malha(cap(0.1, 0.42), mTerno, 0, -0.82, -0.12); ante.rotation.x = 0.5; b.add(ante);
    b.add(malha(esf(0.14, 10), mat(0xb39a6c, { metal: 0, rugosidade: 0.95 }), 0, -1.05, -0.26));
    const des = criarDesentupidor(); des.scale.setScalar(1.25); des.position.set(0, -0.95, -0.3); des.rotation.x = Math.PI / 2 - 0.5; b.add(des);
    b.rotation.x = 0.9; b.rotation.z = lado * 0.12;
    b.userData.des = des;
    return b;
  };
  const braçoE = braco(-1), braçoD = braco(1);
  corpo.add(braçoE, braçoD);

  g.scale.setScalar(1.3);
  g.userData = { corpo, canelas, braçoE, braçoD, desE: braçoE.userData.des, desD: braçoD.userData.des, lenteMat, jatos, cabeca, tampa };
  return g;
}
