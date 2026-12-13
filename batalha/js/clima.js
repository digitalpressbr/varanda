// Clima da fase: chuva, tempestade com relâmpagos, sol saindo no fim, e neve.
// A fase diz o clima em "cenario.clima". As "etapas" contam o tempo ao longo do caminho (p = 0 no começo da fase,
// 1 na entrada da arena): a luz, a neblina, o céu e a chuva vão mudando aos poucos conforme o jogador avança.
// O clima nunca volta atrás: vale o ponto mais adiantado a que o jogador já chegou.
import * as THREE from 'three';
import { tocar, chuva as somChuva } from './som.js';
import { texturaBola } from './modelos.js';

const lerp = THREE.MathUtils.lerp;

export function criarClima(cena, fase, qualidade, luz) {
  const C = fase.cenario.clima;
  if (!C) return null;
  const { sol, hemi, renderer } = luz, L = fase.cenario.luz || {}, F = C.fechado || {};
  const leve = qualidade.grama < 1500;
  // luz "aberta" (a normal da fase) e "fechada" (tempo fechado)
  const aberto = {
    sol: new THREE.Color(L.sol ?? 0xfff0d2), forca: L.forca ?? 2.6, hemiCeu: new THREE.Color(L.hemiCeu ?? 0xdcefff), hemiChao: new THREE.Color(L.hemiChao ?? 0x4a5a34),
    hemiForca: L.hemiForca ?? 1.15, exposicao: L.exposicao ?? 1.12, perto: L.nevoaPerto ?? 32, longe: L.nevoaLonge ?? 108,
  };
  const fechado = {
    sol: new THREE.Color(F.sol ?? 0x8f9db0), forca: F.forca ?? 0.9, hemiCeu: new THREE.Color(F.hemiCeu ?? 0x8a97a8), hemiChao: new THREE.Color(F.hemiChao ?? 0x2c3430),
    hemiForca: F.hemiForca ?? 0.85, exposicao: F.exposicao ?? 0.92, perto: F.nevoaPerto ?? 12, longe: F.nevoaLonge ?? 62,
    nevoa: new THREE.Color(F.nevoa ?? 0x66727a), ceu: new THREE.Color(F.ceu ?? 0x5a646e),
  };
  const corCeuAberta = new THREE.Color(), corNevoaAberta = new THREE.Color(), tmp = new THREE.Color();
  const grupo = new THREE.Group(); grupo.frustumCulled = false; cena.add(grupo);

  // ---------------- chuva: riscos caindo em volta da câmera (uma malha só)
  const R = 15, H = 13, N = C.tipo === 'neve' ? 0 : (leve ? 520 : 1100);
  let riscos = null, base = null, posR = null;
  if (N) {
    base = new Float32Array(N * 4);                    // x, y, z, velocidade
    for (let i = 0; i < N; i++) { base[i * 4] = (Math.random() * 2 - 1) * R; base[i * 4 + 1] = Math.random() * H; base[i * 4 + 2] = (Math.random() * 2 - 1) * R; base[i * 4 + 3] = 19 + Math.random() * 8; }
    posR = new Float32Array(N * 6);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(posR, 3));
    riscos = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xcfdbe8, transparent: true, opacity: 0.34, depthWrite: false, fog: false }));
    riscos.frustumCulled = false; riscos.renderOrder = 5; grupo.add(riscos);
  }
  // ---------------- neve: flocos caindo devagar, balançando
  const NF = C.tipo === 'neve' ? (leve ? 420 : 900) : 0;
  let flocos = null, baseF = null, posF = null;
  if (NF) {
    baseF = new Float32Array(NF * 4);
    for (let i = 0; i < NF; i++) { baseF[i * 4] = (Math.random() * 2 - 1) * R; baseF[i * 4 + 1] = Math.random() * H; baseF[i * 4 + 2] = (Math.random() * 2 - 1) * R; baseF[i * 4 + 3] = Math.random() * 6.28; }
    posF = new Float32Array(NF * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(posF, 3));
    flocos = new THREE.Points(g, new THREE.PointsMaterial({ map: texturaBola(), color: 0xffffff, size: 0.13, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
    flocos.frustumCulled = false; flocos.renderOrder = 5; grupo.add(flocos);
  }

  const etapas = C.etapas || [{ p: 0, chuva: 1, escuro: 1, raios: 0 }];
  const alvo = { chuva: 0, escuro: 0, raios: 0 };
  function naEtapa(p) {
    let a = etapas[0], b = etapas[etapas.length - 1];
    for (let i = 0; i < etapas.length - 1; i++) if (p >= etapas[i].p && p <= etapas[i + 1].p) { a = etapas[i]; b = etapas[i + 1]; break; }
    if (p <= etapas[0].p) b = a; else if (p >= b.p) a = b;
    const k = b.p > a.p ? (p - a.p) / (b.p - a.p) : 0;
    alvo.chuva = lerp(a.chuva, b.chuva, k); alvo.escuro = lerp(a.escuro, b.escuro, k); alvo.raios = lerp(a.raios || 0, b.raios || 0, k);
  }
  const clima = { chuva: 0, escuro: 0, raios: 0, clarao: 0, pMax: 0, tRaio: 5, tTrovao: -1, primeiro: true, tempo: 0, molhado: 0 };

  // clarão do relâmpago: um pulso só, suave, que apaga em meio segundo (nada de pisca-pisca)
  clima.relampago = (forca = 1, comTrovao = true, dist = 60) => {
    clima.clarao = Math.max(clima.clarao, forca);
    if (comTrovao) { clima.tTrovao = 0.35 + dist / 90; clima.distTrovao = dist; }
  };

  clima.atualizar = (dt, cam, p, mundo) => {
    clima.tempo += dt;
    clima.pMax = Math.max(clima.pMax, THREE.MathUtils.clamp(p, 0, 1));
    naEtapa(clima.pMax);
    const k = clima.primeiro ? 1 : Math.min(1, dt * 0.45);             // muda devagar, como o tempo de verdade
    clima.primeiro = false;
    clima.chuva += (alvo.chuva - clima.chuva) * k; clima.escuro += (alvo.escuro - clima.escuro) * k; clima.raios += (alvo.raios - clima.raios) * k;
    const e = clima.escuro;

    // relâmpagos ao longe, só enquanto a tempestade está forte
    if (clima.raios > 0.25) {
      clima.tRaio -= dt * clima.raios;
      if (clima.tRaio <= 0) { clima.tRaio = 6 + Math.random() * 7; clima.relampago(0.55 + Math.random() * 0.35, true, 40 + Math.random() * 90); }
    }
    if (clima.tTrovao >= 0) { clima.tTrovao -= dt; if (clima.tTrovao < 0) tocar.trovao(clima.distTrovao || 60); }
    clima.clarao = Math.max(0, clima.clarao - dt * 2.2);
    const cl = clima.clarao * clima.clarao;

    // luz, neblina e céu entre o tempo aberto e o fechado
    sol.color.copy(aberto.sol).lerp(fechado.sol, e); sol.intensity = lerp(aberto.forca, fechado.forca, e) + cl * 0.6;
    hemi.color.copy(aberto.hemiCeu).lerp(fechado.hemiCeu, e); hemi.groundColor.copy(aberto.hemiChao).lerp(fechado.hemiChao, e);
    hemi.intensity = lerp(aberto.hemiForca, fechado.hemiForca, e) + cl * 0.55;
    renderer.toneMappingExposure = lerp(aberto.exposicao, fechado.exposicao, e);
    cena.environmentIntensity = lerp(0.6, 0.45, e);
    if (cena.fog) {
      corNevoaAberta.copy(mundo.corHorizonte);
      cena.fog.color.copy(corNevoaAberta).lerp(fechado.nevoa, e).lerp(tmp.set(0xb9c4d2), cl * 0.35);
      cena.fog.near = lerp(aberto.perto, fechado.perto, e); cena.fog.far = lerp(aberto.longe, fechado.longe, e);
    }
    if (mundo.cupula) {
      corCeuAberta.set((fase.cenario.ceuFoto && mundo.cupula.material.map ? fase.cenario.ceuFoto.tom : null) ?? 0xffffff);
      mundo.cupula.material.color.copy(corCeuAberta).lerp(fechado.ceu, e).lerp(tmp.set(0xc4cedc), cl * 0.4);
      // céu desenhado (enquanto a foto não carrega): as nuvens escurecem junto e o sol some atrás delas
      for (const o of mundo.ceu.children) {
        if (!o.isSprite) continue;
        const m = o.material;
        if (m.userData.opacidade == null) m.userData.opacidade = m.opacity;
        if (m.blending === THREE.AdditiveBlending) m.opacity = m.userData.opacidade * (1 - e);
        else m.color.set(0xffffff).lerp(fechado.ceu, e * 0.85);
      }
    }

    // chão molhado fica mais escuro; depois da chuva vai secando devagar, mas não seca de todo
    if (mundo.matChao && C.tipo !== 'neve') {
      if (!clima.corSeca) { clima.corSeca = mundo.matChao.color.clone(); clima.corMolhada = clima.corSeca.clone().multiplyScalar(0.8); }
      clima.molhado += ((clima.chuva > 0.12 ? 1 : 0.45) - clima.molhado) * (k >= 1 ? 1 : Math.min(1, dt * 0.25));
      mundo.matChao.color.copy(clima.corSeca).lerp(clima.corMolhada, clima.molhado);
    }

    grupo.position.set(cam.x, Math.max(0, cam.y - 4.5), cam.z);
    if (riscos) {
      const n = Math.round(N * Math.min(1, clima.chuva));
      riscos.visible = n > 0;
      if (n > 0) {
        const vento = 3.2 + e * 2.2, comp = 0.55 + e * 0.35;
        for (let i = 0; i < n; i++) {
          const b = i * 4, v = base[b + 3];
          let y = base[b + 1] - v * dt, x = base[b] + vento * dt;
          if (y < 0) { y += H; x = (Math.random() * 2 - 1) * R; base[b + 2] = (Math.random() * 2 - 1) * R; }
          if (x > R) x -= 2 * R;
          base[b] = x; base[b + 1] = y;
          const o = i * 6, z = base[b + 2];
          posR[o] = x; posR[o + 1] = y; posR[o + 2] = z;
          posR[o + 3] = x + vento * comp / v; posR[o + 4] = y + comp; posR[o + 5] = z;
        }
        riscos.geometry.setDrawRange(0, n * 2); riscos.geometry.attributes.position.needsUpdate = true;
        riscos.material.opacity = 0.24 + 0.14 * e + cl * 0.2;
      }
    }
    if (flocos) {
      const n = Math.round(NF * Math.min(1, clima.chuva));
      flocos.visible = n > 0;
      for (let i = 0; i < n; i++) {
        const b = i * 4;
        let y = baseF[b + 1] - (1.3 + (i % 5) * 0.16) * dt;
        if (y < 0) { y += H; baseF[b] = (Math.random() * 2 - 1) * R; baseF[b + 2] = (Math.random() * 2 - 1) * R; }
        baseF[b + 1] = y;
        const bal = Math.sin(clima.tempo * 0.9 + baseF[b + 3]) * 0.5;
        posF[i * 3] = baseF[b] + bal; posF[i * 3 + 1] = y; posF[i * 3 + 2] = baseF[b + 2] + Math.cos(clima.tempo * 0.7 + baseF[b + 3]) * 0.4;
      }
      flocos.geometry.setDrawRange(0, n); flocos.geometry.attributes.position.needsUpdate = true;
    }
    if (mundo.noTunel && mundo.noTunel(cam.x, cam.z)) { if (riscos) riscos.visible = false; if (flocos) flocos.visible = false; }      // dentro do túnel não chove nem neva
    somChuva(C.tipo === 'neve' ? 0 : clima.chuva);
  };
  clima.remover = () => { cena.remove(grupo); somChuva(0); };
  return clima;
}
