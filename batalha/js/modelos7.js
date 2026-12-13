// Modelos da fase 6 (próprios, feitos com formas geométricas): o chefe Gigante das Lanternas. Robô grande de aço escuro,
// com um holofote no lugar da cabeça, um farol no peito, uma lanterna em cada ombro e quatro televisores pendurados
// no cinto por correntes. As lanternas acendem devagar (sem piscar) antes do soco.
import * as THREE from 'three';
import { mat, caixaRedonda, texturaChiado } from './modelos.js';

const cap = (r, c, s = 10) => new THREE.CapsuleGeometry(r, c, 4, s);
const cil = (r1, r2, h, s = 14) => new THREE.CylinderGeometry(r1, r2, h, s);
const esf = (r, s = 12) => new THREE.SphereGeometry(r, s, Math.max(6, s * 0.75 | 0));
function malha(geo, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; }

export function criarGiganteLanternas() {
  const E = 1.9;
  const corpo = new THREE.Group(), fig = new THREE.Group(); corpo.add(fig); fig.scale.setScalar(E);
  const mArm = mat(0x343a44, { metal: 0.55, rugosidade: 0.5 });           // aço escuro
  const mArm2 = mat(0x4b525e, { metal: 0.6, rugosidade: 0.4 });         // placas mais claras
  const mJunta = mat(0x1a1c21, { metal: 0.4, rugosidade: 0.65 });
  const mAmarelo = mat(0xc79a1e, { metal: 0.45, rugosidade: 0.5 });       // faixas de aviso e carcaça das lanternas
  const mAco = mat(0x9aa3ae, { metal: 0.95, rugosidade: 0.22 });
  // vidro de todas as lanternas (a cor muda com a força da luz), halo em volta de cada uma e os fachos
  const lenteMat = new THREE.MeshBasicMaterial({ color: 0x6b5a2a, fog: false });
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const fachoMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const halos = [];
  // lanterna: carcaça em cone, aro de aço, vidro e halo. Aponta para a frente (-z).
  const lanterna = (pai, x, y, z, r, comp, facho) => {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const carc = malha(cil(r, r * 0.62, comp, 16), mAmarelo, 0, 0, 0); carc.rotation.x = -Math.PI / 2;
    const aro = malha(new THREE.TorusGeometry(r * 1.02, r * 0.11, 8, 20), mAco, 0, 0, -comp / 2);
    const vidro = malha(new THREE.CircleGeometry(r * 0.94, 20), lenteMat, 0, 0, -comp / 2 - 0.012); vidro.rotation.y = Math.PI;
    const fundo = malha(cil(r * 0.64, r * 0.5, comp * 0.3, 12), mJunta, 0, 0, comp * 0.62); fundo.rotation.x = -Math.PI / 2;
    const halo = malha(esf(r * 1.9, 12), haloMat, 0, 0, -comp / 2 - 0.05); halos.push(halo);
    g.add(carc, aro, vidro, fundo, halo);
    if (facho) {                                                    // facho de luz: cone aberto que sai do vidro
      const f = malha(new THREE.ConeGeometry(r * 3.4, facho, 18, 1, true), fachoMat, 0, 0, -comp / 2 - facho / 2); f.rotation.x = Math.PI / 2; g.add(f);
    }
    pai.add(g); return g;
  };

  const perna = lado => {
    const q = new THREE.Group(); q.position.set(lado * 0.4, 1.45, 0);
    q.add(malha(cap(0.24, 0.4), mJunta, 0, -0.36, 0), malha(caixaRedonda(0.46, 0.56, 0.44, 0.09), mArm, 0, -0.34, -0.04),      // coxa
      malha(esf(0.22, 10), mArm2, 0, -0.72, -0.03), malha(cap(0.2, 0.42), mJunta, 0, -1.05, 0),
      malha(caixaRedonda(0.42, 0.6, 0.4, 0.08), mArm, 0, -1.04, -0.05),                                                       // caneleira
      malha(new THREE.BoxGeometry(0.43, 0.07, 0.41), mAmarelo, 0, -0.82, -0.05),
      malha(caixaRedonda(0.46, 0.24, 0.74, 0.08), mArm2, 0, -1.34, -0.12));                                                   // bota
    fig.add(q); return q;
  };
  const pernaE = perna(-1), pernaD = perna(1);

  const tronco = new THREE.Group(); tronco.position.y = 1.45; fig.add(tronco);
  tronco.add(malha(caixaRedonda(1.0, 0.34, 0.62, 0.1), mJunta, 0, 0.08, 0),
    malha(caixaRedonda(1.1, 0.14, 0.7, 0.05), mAmarelo, 0, 0.27, 0),                    // cinto (as TVs ficam penduradas nele)
    malha(caixaRedonda(0.92, 0.5, 0.6, 0.13), mJunta, 0, 0.58, 0),                      // barriga
    malha(caixaRedonda(1.56, 0.86, 0.84, 0.2), mArm, 0, 1.14, 0),                       // peitoral largo
    malha(caixaRedonda(1.3, 0.3, 0.5, 0.1), mArm2, 0, 1.2, 0.36),                       // mochila de baterias
    malha(cil(0.36, 0.42, 0.2, 14), mArm2, 0, 1.64, 0), malha(cil(0.18, 0.18, 0.22, 10), mJunta, 0, 1.8, 0));       // gola e pescoço
  for (const lado of [-1, 1]) { const f = malha(new THREE.BoxGeometry(0.1, 0.6, 0.03), mAmarelo, lado * 0.58, 1.14, -0.425); f.rotation.z = lado * 0.3; tronco.add(f); }
  lanterna(tronco, 0, 1.12, -0.5, 0.3, 0.22, 3.4);                                      // farol do peito

  // ombreiras com uma lanterna em cima de cada uma
  for (const lado of [-1, 1]) {
    const o = malha(esf(0.44, 14), mArm2, lado * 1.0, 1.42, 0); o.scale.set(1.15, 0.8, 1.2); tronco.add(o);
    tronco.add(malha(cil(0.1, 0.12, 0.14, 10), mJunta, lado * 1.0, 1.78, 0.02));
    lanterna(tronco, lado * 1.0, 1.98, -0.08, 0.2, 0.46, 0);
  }

  // cabeça: um holofote grande, com alça em cima e um visor de aço embaixo do vidro
  const cabeca = new THREE.Group(); cabeca.position.set(0, 2.3, -0.02); tronco.add(cabeca);
  lanterna(cabeca, 0, 0, -0.06, 0.46, 0.66, 4.6);
  const alca = malha(new THREE.TorusGeometry(0.26, 0.045, 8, 16, Math.PI), mAco, 0, 0.4, 0.05); alca.rotation.y = Math.PI / 2; cabeca.add(alca);
  cabeca.add(malha(caixaRedonda(0.7, 0.12, 0.2, 0.04), mArm, 0, -0.44, -0.28));
  for (const lado of [-1, 1]) cabeca.add(malha(cil(0.05, 0.05, 0.16, 8), mAco, lado * 0.47, 0, 0.0).rotateZ(Math.PI / 2));

  const punhos = [];
  const braco = lado => {
    const b = new THREE.Group(); b.position.set(lado * 1.04, 1.34, 0);
    b.add(malha(cap(0.2, 0.42), mJunta, 0, -0.4, 0), malha(caixaRedonda(0.4, 0.5, 0.4, 0.09), mArm, 0, -0.38, 0),
      malha(esf(0.19, 10), mArm2, 0, -0.76, 0), malha(cap(0.18, 0.34), mJunta, 0, -1.06, 0),
      malha(caixaRedonda(0.44, 0.48, 0.44, 0.09), mArm2, 0, -1.06, 0),                                                        // braçadeira
      malha(new THREE.BoxGeometry(0.45, 0.07, 0.45), mAmarelo, 0, -0.86, 0),
      malha(caixaRedonda(0.5, 0.46, 0.52, 0.12), mArm, 0, -1.5, 0));                                                          // punho fechado, bem grande
    for (let i = 0; i < 4; i++) b.add(malha(cil(0.05, 0.05, 0.12, 8), mAco, -0.17 + i * 0.113, -1.72, -0.12).rotateZ(Math.PI / 2));   // nós dos dedos, de aço
    const p = new THREE.Object3D(); p.position.set(0, -1.6, 0); b.add(p); punhos.push(p);
    tronco.add(b); return b;
  };
  const bracoE = braco(-1), bracoD = braco(1);

  // quatro televisores pendurados no cinto por correntes: dois de cada lado, balançam quando ele anda
  const chiado = texturaChiado().clone(); chiado.needsUpdate = true;
  const telaMat = new THREE.MeshBasicMaterial({ map: chiado, color: 0xffc860, fog: false });
  const tvs = [];
  for (const [x, z, ry] of [[-0.6, -0.24, 0.35], [0.6, -0.24, -0.35], [-0.62, 0.26, 2.6], [0.62, 0.26, -2.6]]) {
    const p = new THREE.Group(); p.position.set(x, 0.22, z); p.rotation.y = ry;
    p.add(malha(cil(0.018, 0.018, 0.4, 5), mAco, -0.12, -0.2, 0), malha(cil(0.018, 0.018, 0.4, 5), mAco, 0.12, -0.2, 0),
      malha(caixaRedonda(0.46, 0.36, 0.34, 0.05), mArm, 0, -0.58, 0), malha(caixaRedonda(0.4, 0.3, 0.04, 0.02), mJunta, 0, -0.58, -0.165));
    const tela = malha(new THREE.PlaneGeometry(0.34, 0.24), telaMat, 0, -0.58, -0.19); tela.rotation.y = Math.PI; p.add(tela);
    p.add(malha(cil(0.012, 0.012, 0.2, 4), mAco, -0.1, -0.32, 0.05).rotateZ(0.5), malha(cil(0.012, 0.012, 0.2, 4), mAco, 0.1, -0.32, 0.05).rotateZ(-0.5));    // antenas
    tronco.add(p); tvs.push({ p, ry, fase: x * 3 + z * 5 });
  }

  corpo.userData = { fig, tronco, pernaE, pernaD, bracoE, bracoD, cabeca, lenteMat, haloMat, fachoMat, halos, tvs, chiado, telaMat, punhos, escala: E };
  return corpo;
}

// marca no chão: disco com aro. Vermelha mostra onde o punho do chefe vai bater; azul, onde cai a bola de neve ou a ponta de gelo.
export function criarMarcaSoco(raio, cor = 0xff3a2a, corAro = 0xff5a3a) {
  const g = new THREE.Group();
  const disco = new THREE.Mesh(new THREE.CircleGeometry(raio, 36), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.2, depthWrite: false, fog: false }));
  disco.rotation.x = -Math.PI / 2;
  const aro = new THREE.Mesh(new THREE.RingGeometry(raio - 0.22, raio, 40), new THREE.MeshBasicMaterial({ color: corAro, transparent: true, opacity: 0.9, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  aro.rotation.x = -Math.PI / 2; aro.position.y = 0.02;
  g.add(disco, aro); g.position.y = 0.14; g.visible = false; g.userData = { disco, aro };
  return g;
}
