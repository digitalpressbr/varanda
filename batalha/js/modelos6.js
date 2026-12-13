// Bichos-robô da floresta (modelos próprios, feitos com formas geométricas): lobo-robô e urso-robô.
// São bichos de pelo escuro com partes de máquina: placas de aço, juntas à mostra, mandíbula de metal e olhos vermelhos.
// O bicho olha para -z. Cada um vira poucas malhas (corpo, pernas e luzes), para o celular desenhar vários sem pesar.
import * as THREE from 'three';
import { caixaRedonda } from './modelos.js';
import { tex } from './texturas.js';
import { juntar, tubo } from './modelos3.js';

const cap = (r, c, s = 10) => new THREE.CapsuleGeometry(r, c, 5, s);
const cil = (r1, r2, h, s = 10) => new THREE.CylinderGeometry(r1, r2, h, s);
const esf = (r, s = 12) => new THREE.SphereGeometry(r, s, Math.max(6, s * 0.75 | 0));
const cone = (r, h, s = 6) => new THREE.ConeGeometry(r, h, s);
const DEITADO = [Math.PI / 2, 0, 0];
let _mat = null;
const cache = {};

function geosLobo() {
  if (cache.lobo) return cache.lobo;
  const pelo = 0x2c3038, pelo2 = 0x444b56, aco = 0x7c8792, escuro = 0x15171b, det = 0xa3241c, osso = 0xe8e4d8;
  const Q = [0, 0.78, 0.5];                                  // quadril: o tronco gira em volta dele (no bote o lobo levanta a frente)
  const r = (x, y, z) => [x - Q[0], y - Q[1], z - Q[2]];
  const corpo = [
    { g: cap(0.23, 0.62), cor: pelo, pos: r(0, 0.8, 0.06), rot: DEITADO },                          // tronco
    { g: esf(0.3, 14), cor: pelo, pos: r(0, 0.84, -0.38), esc: [0.92, 1.05, 1.15] },                // peito
    { g: esf(0.24, 12), cor: pelo2, pos: r(0, 0.8, 0.5), esc: [0.95, 1, 1.1] },                     // anca
    { g: caixaRedonda(0.3, 0.07, 0.46, 0.03), cor: aco, pos: r(0, 1.07, -0.2), rot: [0.08, 0, 0] }, // placa das costas
    { g: caixaRedonda(0.24, 0.06, 0.34, 0.025), cor: aco, pos: r(0, 1.0, 0.28), rot: [-0.1, 0, 0] },
    { g: caixaRedonda(0.07, 0.04, 0.9, 0.015), cor: escuro, pos: r(0, 1.09, 0.0) },                 // espinha de cabos
    { g: caixaRedonda(0.46, 0.2, 0.2, 0.06), cor: aco, pos: r(0, 0.86, -0.5) },                     // ombreira de aço
    { g: cil(0.05, 0.05, 0.5, 8), cor: escuro, pos: r(0, 0.62, 0.05), rot: DEITADO },               // tubo da barriga
    tubo(r(0, 0.94, -0.52), r(0, 1.1, -0.8), 0.17, 0.13, pelo),                                     // pescoço
    { g: cil(0.14, 0.15, 0.06, 10), cor: aco, pos: r(0, 1.02, -0.66), rot: [0.55, 0, 0] },          // colar de aço
    { g: caixaRedonda(0.26, 0.23, 0.3, 0.08), cor: pelo2, pos: r(0, 1.14, -0.92) },                 // cabeça
    { g: caixaRedonda(0.2, 0.08, 0.2, 0.03), cor: aco, pos: r(0, 1.26, -0.9) },                     // placa da testa
    tubo(r(0, 1.11, -1.02), r(0, 1.06, -1.34), 0.105, 0.065, aco),                                  // focinho de metal
    { g: esf(0.04, 8), cor: escuro, pos: r(0, 1.075, -1.36) },                                      // nariz
    { g: caixaRedonda(0.12, 0.04, 0.3, 0.015), cor: escuro, pos: r(0, 0.975, -1.16), rot: [0.3, 0, 0] },   // mandíbula aberta
    { g: cone(0.07, 0.22, 4), cor: pelo, pos: r(0.1, 1.33, -0.84), rot: [-0.2, 0, -0.15] },         // orelhas
    { g: cone(0.07, 0.22, 4), cor: pelo, pos: r(-0.1, 1.33, -0.84), rot: [-0.2, 0, 0.15] },
    tubo(r(0, 0.88, 0.68), r(0, 1.02, 1.04), 0.085, 0.06, pelo),                                    // cauda
    tubo(r(0, 1.02, 1.04), r(0, 0.92, 1.42), 0.07, 0.025, pelo2),
    { g: cil(0.062, 0.062, 0.05, 8), cor: aco, pos: r(0, 0.97, 0.9), rot: [1.2, 0, 0] },
    { g: esf(0.1, 8), cor: aco, pos: r(0.21, 0.8, -0.4) }, { g: esf(0.1, 8), cor: aco, pos: r(-0.21, 0.8, -0.4) },    // juntas dos ombros
    { g: esf(0.1, 8), cor: aco, pos: r(0.2, 0.78, 0.48) }, { g: esf(0.1, 8), cor: aco, pos: r(-0.2, 0.78, 0.48) },
  ];
  for (const x of [-0.05, 0.05]) {                                                                 // presas
    corpo.push({ g: cone(0.018, 0.09, 5), cor: osso, pos: r(x, 1.0, -1.3), rot: [Math.PI, 0, 0] });
    corpo.push({ g: cone(0.016, 0.07, 5), cor: osso, pos: r(x, 1.015, -1.26), rot: [0.3, 0, 0] });
  }
  const luz = [
    { g: esf(0.036, 8), pos: r(0.1, 1.185, -1.05) }, { g: esf(0.036, 8), pos: r(-0.1, 1.185, -1.05) },       // olhos
    { g: caixaRedonda(0.035, 0.02, 0.5, 0.008), pos: r(0, 1.115, -0.1) },                                    // luz da espinha
  ];
  const cima = (tras) => [
    tubo([0, 0, 0], [0, -0.36, tras ? -0.09 : 0.05], tras ? 0.12 : 0.09, 0.065, pelo),
    { g: caixaRedonda(0.13, 0.2, 0.06, 0.02), cor: aco, pos: [0, -0.16, tras ? -0.13 : -0.07] },
    { g: esf(0.07, 8), cor: escuro, pos: [0, -0.37, tras ? -0.09 : 0.05] },
  ];
  const baixo = (tras) => [
    tubo([0, 0, 0], [0, -0.36, tras ? 0.09 : -0.05], 0.055, 0.042, aco),
    { g: cil(0.018, 0.018, 0.3, 6), cor: det, pos: [0.035, -0.18, tras ? 0.06 : -0.01], rot: [tras ? 0.24 : -0.14, 0, 0] },      // pistão
    { g: caixaRedonda(0.12, 0.07, 0.18, 0.03), cor: escuro, pos: [0, -0.385, tras ? 0.05 : -0.1] },
    { g: cone(0.018, 0.07, 4), cor: osso, pos: [0.035, -0.4, tras ? -0.05 : -0.2], rot: [-1.9, 0, 0] },
    { g: cone(0.018, 0.07, 4), cor: osso, pos: [-0.035, -0.4, tras ? -0.05 : -0.2], rot: [-1.9, 0, 0] },
  ];
  return cache.lobo = {
    quadril: Q, corpo: juntar(corpo), luz: juntar(luz),
    pernas: [
      { x: -0.21, y: 0.8, z: -0.4, cima: juntar(cima(false)), baixo: juntar(baixo(false)), frente: true },
      { x: 0.21, y: 0.8, z: -0.4, frente: true },
      { x: -0.2, y: 0.78, z: 0.48, cima: juntar(cima(true)), baixo: juntar(baixo(true)), frente: false },
      { x: 0.2, y: 0.78, z: 0.48, frente: false },
    ],
    joelho: -0.37, corLuz: 0xff2a1a, escala: 1.15,
  };
}

function geosUrso() {
  if (cache.urso) return cache.urso;
  const pelo = 0x3a2c22, pelo2 = 0x54402f, aco = 0x7e8893, escuro = 0x16171a, det = 0xc8791c, osso = 0xe8e4d8;
  const Q = [0, 1.12, 0.72];
  const r = (x, y, z) => [x - Q[0], y - Q[1], z - Q[2]];
  const corpo = [
    { g: cap(0.5, 0.85, 12), cor: pelo, pos: r(0, 1.22, 0.1), rot: DEITADO },                        // tronco
    { g: esf(0.62, 16), cor: pelo, pos: r(0, 1.36, -0.55), esc: [1, 1, 1.05] },                      // corcova dos ombros
    { g: esf(0.56, 14), cor: pelo2, pos: r(0, 1.17, 0.75), esc: [1, 0.98, 1] },                      // garupa
    { g: esf(0.5, 12), cor: pelo2, pos: r(0, 0.95, -0.15), esc: [0.9, 0.7, 1.5] },                   // barriga
    { g: caixaRedonda(0.64, 0.1, 0.8, 0.04), cor: aco, pos: r(0, 1.83, -0.2), rot: [0.16, 0, 0] },   // couraça das costas
    { g: caixaRedonda(0.54, 0.09, 0.6, 0.04), cor: aco, pos: r(0, 1.68, 0.5), rot: [-0.2, 0, 0] },
    { g: esf(0.36, 12), cor: aco, pos: r(0.44, 1.5, -0.56), esc: [0.6, 0.85, 1] },                   // ombreiras
    { g: esf(0.36, 12), cor: aco, pos: r(-0.44, 1.5, -0.56), esc: [0.6, 0.85, 1] },
    { g: cil(0.07, 0.07, 0.42, 8), cor: escuro, pos: r(0.2, 1.98, 0.28), rot: [-0.25, 0, 0] },       // escapamentos
    { g: cil(0.07, 0.07, 0.42, 8), cor: escuro, pos: r(-0.2, 1.98, 0.28), rot: [-0.25, 0, 0] },
    { g: cil(0.08, 0.08, 0.03, 8), cor: det, pos: r(0.2, 2.18, 0.23), rot: [-0.25, 0, 0] },
    { g: cil(0.08, 0.08, 0.03, 8), cor: det, pos: r(-0.2, 2.18, 0.23), rot: [-0.25, 0, 0] },
    tubo(r(0, 1.38, -0.9), r(0, 1.36, -1.2), 0.4, 0.32, pelo),                                       // pescoço
    { g: cil(0.36, 0.38, 0.09, 12), cor: aco, pos: r(0, 1.37, -1.02), rot: DEITADO },                // colar de aço
    { g: caixaRedonda(0.5, 0.44, 0.46, 0.15), cor: pelo2, pos: r(0, 1.36, -1.34) },                  // cabeça
    { g: caixaRedonda(0.36, 0.1, 0.3, 0.04), cor: aco, pos: r(0, 1.6, -1.32) },                      // placa da testa
    { g: caixaRedonda(0.26, 0.2, 0.32, 0.07), cor: aco, pos: r(0, 1.26, -1.66) },                    // focinho de metal
    { g: esf(0.06, 8), cor: escuro, pos: r(0, 1.32, -1.83) },
    { g: caixaRedonda(0.22, 0.06, 0.3, 0.02), cor: escuro, pos: r(0, 1.1, -1.6), rot: [0.28, 0, 0] },      // mandíbula
    { g: esf(0.1, 8), cor: pelo, pos: r(0.21, 1.62, -1.2) }, { g: esf(0.1, 8), cor: pelo, pos: r(-0.21, 1.62, -1.2) },     // orelhas
    { g: esf(0.2, 10), cor: aco, pos: r(0.4, 1.18, -0.56) }, { g: esf(0.2, 10), cor: aco, pos: r(-0.4, 1.18, -0.56) },     // juntas
    { g: esf(0.2, 10), cor: aco, pos: r(0.38, 1.08, 0.72) }, { g: esf(0.2, 10), cor: aco, pos: r(-0.38, 1.08, 0.72) },
    { g: esf(0.12, 8), cor: pelo, pos: r(0, 1.28, 1.26) },                                           // rabo curto
  ];
  for (const x of [-0.08, 0.08]) {
    corpo.push({ g: cone(0.03, 0.13, 5), cor: osso, pos: r(x, 1.13, -1.78), rot: [Math.PI, 0, 0] });
    corpo.push({ g: cone(0.026, 0.1, 5), cor: osso, pos: r(x, 1.16, -1.72), rot: [0.3, 0, 0] });
  }
  const luz = [
    { g: esf(0.05, 8), pos: r(0.15, 1.46, -1.56) }, { g: esf(0.05, 8), pos: r(-0.15, 1.46, -1.56) },          // olhos
    { g: esf(0.13, 10), pos: r(0, 0.98, -0.98), esc: [1, 1, 0.5] },                                           // reator do peito
    { g: caixaRedonda(0.05, 0.03, 0.7, 0.01), pos: r(0, 1.9, -0.18), rot: [0.16, 0, 0] },                     // luz da couraça
  ];
  const cima = (tras) => [
    tubo([0, 0, 0], [0, -0.52, tras ? -0.1 : 0.04], tras ? 0.24 : 0.2, 0.15, pelo),
    { g: caixaRedonda(0.3, 0.32, 0.1, 0.04), cor: aco, pos: [0, -0.24, tras ? -0.22 : -0.17] },
    { g: esf(0.15, 8), cor: escuro, pos: [0, -0.53, tras ? -0.1 : 0.04] },
  ];
  const baixo = (tras) => [
    tubo([0, 0, 0], [0, -0.46, tras ? 0.1 : -0.04], 0.14, 0.12, aco),
    { g: cil(0.03, 0.03, 0.4, 6), cor: det, pos: [0.1, -0.23, tras ? 0.08 : 0.0], rot: [tras ? 0.22 : -0.09, 0, 0] },
    { g: caixaRedonda(0.3, 0.14, 0.4, 0.06), cor: escuro, pos: [0, -0.52, tras ? 0.04 : -0.14] },
    { g: cone(0.035, 0.16, 4), cor: osso, pos: [0.09, -0.54, tras ? -0.2 : -0.38], rot: [-1.8, 0, 0] },
    { g: cone(0.035, 0.16, 4), cor: osso, pos: [0, -0.54, tras ? -0.2 : -0.38], rot: [-1.8, 0, 0] },
    { g: cone(0.035, 0.16, 4), cor: osso, pos: [-0.09, -0.54, tras ? -0.2 : -0.38], rot: [-1.8, 0, 0] },
  ];
  return cache.urso = {
    quadril: Q, corpo: juntar(corpo), luz: juntar(luz),
    pernas: [
      { x: -0.4, y: 1.18, z: -0.56, cima: juntar(cima(false)), baixo: juntar(baixo(false)), frente: true },
      { x: 0.4, y: 1.18, z: -0.56, frente: true },
      { x: -0.38, y: 1.08, z: 0.72, cima: juntar(cima(true)), baixo: juntar(baixo(true)), frente: false },
      { x: 0.38, y: 1.08, z: 0.72, frente: false },
    ],
    joelho: -0.53, corLuz: 0xff3a14,
  };
}

function montar(G) {
  if (!_mat) _mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.62, map: tex.riscos() });
  const g = new THREE.Group(), f = new THREE.Group(); f.scale.setScalar(G.escala || 1); g.add(f);
  const corpo = new THREE.Group(); corpo.position.set(...G.quadril); f.add(corpo);       // tronco, cabeça e pernas da frente giram em volta do quadril
  corpo.add(new THREE.Mesh(G.corpo, _mat));
  const luzMat = new THREE.MeshBasicMaterial({ color: G.corLuz, fog: false });
  corpo.add(new THREE.Mesh(G.luz, luzMat));
  const pernas = [];
  let gc = null, gb = null;
  for (const p of G.pernas) {
    if (p.cima) { gc = p.cima; gb = p.baixo; }
    const q = new THREE.Group(), j = new THREE.Group();
    q.add(new THREE.Mesh(gc, _mat)); j.position.y = G.joelho; j.add(new THREE.Mesh(gb, _mat)); q.add(j);
    if (p.frente) { q.position.set(p.x - G.quadril[0], p.y - G.quadril[1], p.z - G.quadril[2]); corpo.add(q); }
    else { q.position.set(p.x, p.y, p.z); f.add(q); }
    pernas.push({ q, j, frente: p.frente, lado: Math.sign(p.x) });
  }
  g.userData = { fig: f, corpo, pernas, luzMat, corLuz: G.corLuz };
  return g;
}
export function criarLoboRobo() { return montar(geosLobo()); }
export function criarUrsoRobo() { return montar(geosUrso()); }
