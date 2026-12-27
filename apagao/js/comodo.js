// Cômodo em 360 graus: a foto base cobre tudo e, no que está à vista, entram quadros de alta resolução. As pistas são peças soltas na cena, com foto própria.
import { GLSL, GIRO, efeitos, luzes } from './vida.js';
const PI = Math.PI, G = PI / 180, LAT = PI * 1344 / 2970;               // a foto cobre 360 graus e LAT para cima e para baixo
const VS = 'attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;varying vec2 q;uniform sampler2D foto;uniform vec2 olho,abre;uniform float t,raio,lat;uniform vec4 luz[4];uniform vec4 cor[4];uniform vec4 janela;uniform vec4 tv;
uniform sampler2D q0,q1,q2,q3,q4,q5;uniform vec4 onde[6];
vec3 fino(sampler2D s,vec4 o,vec2 u,vec3 f){if(o.w<=0.)return f;vec2 v=(u-o.xy)*vec2(8.,4.);if(v.x<0.||v.y<0.||v.x>=1.||v.y>=1.)return f;return mix(f,texture2D(s,v*(1.-2.*vec2(o.z,o.z*1.09))+vec2(o.z,o.z*1.09)).rgb,o.w);}
${GLSL}
vec3 cena(vec2 u){vec3 f=texture2D(foto,u).rgb;f=fino(q0,onde[0],u,f);f=fino(q1,onde[1],u,f);f=fino(q2,onde[2],u,f);f=fino(q3,onde[3],u,f);f=fino(q4,onde[4],u,f);return fino(q5,onde[5],u,f);}
vec2 uv(vec2 p){return vec2(p.x/360.+.5,.5-radians(p.y)/(2.*lat));}
void main(){vec3 d=normalize(vec3(q.x*abre.x,q.y*abre.y,1.));float c=cos(olho.y),s=sin(olho.y);d=vec3(d.x,d.y*c+d.z*s,d.z*c-d.y*s);
float la=asin(d.y),lo=atan(d.x,d.z)+olho.x;lo=mod(lo+3.14159265,6.2831853)-3.14159265;vec2 u=vec2(lo/6.2831853+.5,.5-la/(2.*lat));
vec2 p=degrees(vec2(lo,la));float br=1.;vec3 ch=vec3(0.),f=vec3(0.);if(gira(p)){for(int i=0;i<6;i++)f+=cena(uv(pas(p,float(i)*.13)))/6.;}else{vec2 o=mexe(p,texture2D(vida,u).rgb,br,ch);f=cena(uv(p+o));}f=f*br+ch;vec3 soma=vec3(0.);
for(int i=0;i<4;i++){float dx=mod(lo-luz[i].x+3.14159265,6.2831853)-3.14159265;float r=length(vec2(dx*cos(la),la-luz[i].y))/luz[i].z;soma+=f*cor[i].rgb*exp(-r*r)*luz[i].w;}
vec2 v=(vec2(lo,la)-tv.xy)/tv.zw;if(abs(v.x)<1.&&abs(v.y)<1.){float n=ru(floor(v*vec2(90.,70.))+floor(t*18.));f*=.72+.55*n;f*=1.-.3*smoothstep(.12,0.,abs(fract(v.y*.5+t*.13)-.5));}
vec2 w=(vec2(lo,la)-janela.xy)/janela.zw;float jan=smoothstep(1.,.9,abs(w.x))*smoothstep(1.,.9,abs(w.y));
soma+=raio*(f*.9+jan*smoothstep(.05,.3,f.b)*vec3(.3,.38,.5));
f+=soma;f*=1.-.28*dot(q,q)*.5;gl_FragColor=vec4(f,1.);}`;
// pista: quadro com perspectiva certa, clareado pela luz do ponto onde está
const VP = 'attribute vec3 p;attribute vec2 u;varying vec2 v;varying vec2 q;uniform vec2 olho,abre;void main(){float a=cos(olho.x),b=sin(olho.x),k=cos(olho.y),s=sin(olho.y);float X=p.x*a-p.y*b,Z0=p.x*b+p.y*a,Y=p.z*k-Z0*s,Z=Z0*k+p.z*s;gl_Position=vec4(X/abre.x,Y/abre.y,0.,Z);v=u;q=vec2(X/abre.x,Y/abre.y)/max(Z,.01);}';
const FP = 'precision mediump float;varying vec2 v;varying vec2 q;uniform sampler2D foto;uniform vec3 tom;uniform float raio;void main(){vec4 c=texture2D(foto,v);c.rgb*=(tom+raio*.6)*(1.-.14*min(2.,dot(q,q)));gl_FragColor=c;}';
const perto = (a, b) => { const d = (a - b + PI) % (2 * PI); return (d < 0 ? d + 2 * PI : d) - PI; };
const imagem = u => new Promise((ok, nao) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => nao(new Error('Não abriu ' + u)); i.src = u; });

export async function abrirComodo(tela, C, avisa) {
  const gl = tela.getContext('webgl', { antialias: false, alpha: false }); if (!gl) throw new Error('Este aparelho não abre o giro de 360 graus.');
  const foto = await imagem(C.foto), maior = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const L = Math.min(foto.width, maior, 6144), base = document.createElement('canvas'); base.width = L; base.height = Math.round(foto.height * L / foto.width);
  const c = base.getContext('2d'); c.drawImage(foto, 0, 0, L, base.height);
  const programa = (v, f) => { const x = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(x, o); } gl.bindAttribLocation(x, 0, 'p'); gl.linkProgram(x); return x; };
  const pr = programa(VS, FS), pp = programa(VP, FP), lugarDe = {}; gl.useProgram(pr); const U = n => (lugarDe[n] ||= gl.getUniformLocation(pr, n));
  const tri = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tri); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0);
  const fotoBase = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, fotoBase); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, base);
  const textura = (n, i) => { const x = gl.createTexture(); gl.activeTexture(n); gl.bindTexture(gl.TEXTURE_2D, x); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); if (i) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3)); gl.activeTexture(gl.TEXTURE0); return x; };
  textura(gl.TEXTURE7, C.vida && await imagem(C.vida).catch(() => null)); gl.uniform1i(U('vida'), 7); { const [a, b] = efeitos(GIRO[C.lugar]); gl.uniform4fv(U('ef'), a); gl.uniform2fv(U('tp'), b); }
  // luz do ambiente em volta de um ponto, para a pista combinar com a cena sem sumir no escuro
  const mini = document.createElement('canvas'); mini.width = 90; mini.height = 41; const mc = mini.getContext('2d', { willReadFrequently: true }); mc.drawImage(base, 0, 0, 90, 41); base.width = 1; const px = mc.getImageData(0, 0, 90, 41).data;
  const tomDe = (lon, lat) => { const X = Math.round((lon / (2 * PI) + .5) * 90), Y = Math.round((.5 - lat / (2 * LAT)) * 41), m = [0, 0, 0]; let n = 0; for (let a = -3; a <= 3; a++) for (let b = -2; b <= 2; b++) { const k = 4 * (Math.min(40, Math.max(0, Y + b)) * 90 + (X + a + 180) % 90); for (let i = 0; i < 3; i++) m[i] += px[k + i] / 255; n++; } const l = (m[0] * .3 + m[1] * .59 + m[2] * .11) / n || .1, f = Math.min(1.05, .72 + l * 1.15); return m.map(v => f * (.6 + .4 * Math.min(1.5, v / n / l))); };
  const pecas = [], dir = p => { const d = [p[0] - C.olho[0], p[1] - C.olho[1], p[2] - C.olho[2]]; return { lon: Math.atan2(d[0], d[1]), lat: Math.atan2(d[2], Math.hypot(d[0], d[1])), d }; };
  for (const p of C.pistas) {
    let t; if (p.peca) t = await C.pecaDaPista(p); else { const f = await C.fotoDaPista(p); t = document.createElement('canvas'); t.width = 1024; t.height = p.foto === 'pegadas' ? 2048 : 1024; const tc = t.getContext('2d'); tc.imageSmoothingQuality = 'high'; if (p.foto === 'pegadas') tc.globalAlpha = .7; tc.drawImage(f, 0, 0, t.width, t.height); }
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    if (p.peca) {                                                          // recorte feito do ponto de vista do jogador: fica de frente para ele, na distância certa
      const { alvo, abre: A } = p.peca, m = dir(alvo), D = Math.hypot(...m.d), f = m.d.map(v => v / D), q = Math.hypot(f[0], f[1]), a = [f[1] / q, -f[0] / q, 0], b = [-f[0] * f[2] / q, -f[1] * f[2] / q, q], k = A * D;
      const v = [[-1, -1, 0, 1], [1, -1, 1, 1], [-1, 1, 0, 0], [1, 1, 1, 0]].flatMap(([x, y, s, z]) => [...m.d.map((c, i) => c + a[i] * k * x + b[i] * k * y), s, z]), bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      p.lon = m.lon; p.lat = m.lat; p.raio = Math.atan(A) * (p.foto === 'sangue' ? .6 : .72); pecas.push({ p, tex, bf, tom: p.foto === 'sangue' ? [1, 1, 1] : tomDe(m.lon, m.lat).map(v => v * (p.crime ? .76 : 1)) }); continue;
    }
    const [w, h] = p.t, { d } = dir(p.p), n = Math.hypot(d[0], d[1]), g = p.giro === undefined ? 0 : p.giro * G;
    let a, b;                                                            // a: lado da foto, b: para cima na foto
    if (p.deitada) { b = p.giro === undefined ? [d[0] / n, d[1] / n, 0] : [-Math.sin(g), Math.cos(g), 0]; a = [b[1], -b[0], 0]; } else { a = [d[1] / n, -d[0] / n, 0]; const i = Math.min(1, -d[2] / Math.hypot(...d)); b = [d[0] / n * i, d[1] / n * i, Math.sqrt(1 - i * i)]; }
    const c0 = p.deitada ? d : d.map((v, i) => v + b[i] * h * .22), pt = (x, y) => c0.map((v, i) => v + a[i] * w * x + b[i] * h * y), v = [[-.5, -.5, 0, 1], [.5, -.5, 1, 1], [-.5, .5, 0, 0], [.5, .5, 1, 0]].flatMap(([x, y, s, z]) => [...pt(x, y), s, z]);
    const bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    const meio = dir(c0.map((x, i) => x + C.olho[i])), dist = Math.hypot(...c0); p.lon = meio.lon; p.lat = meio.lat; p.raio = Math.atan(Math.max(w, h) * .5 / dist); pecas.push({ p, tex, bf, tom: tomDe(meio.lon, meio.lat) });
  }
  const pu = gl.getAttribLocation(pp, 'u'), PU = Object.fromEntries(['olho', 'abre', 'tom', 'raio', 'foto'].map(n => [n, gl.getUniformLocation(pp, n)]));
  // quadros de alta resolução: 8 colunas por 4 linhas, só os que estão à vista, no máximo 10 guardados
  const quadros = new Map(); let ultimaTroca = 0, pedindo = 0;
  const alta = t => {
    if (!C.zoom) return []; const A = abre(), L = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const lon = ((i + .5) / 8 - .5) * 2 * PI, lat = (.5 - (j + .5) / 4) * 2 * LAT; L.push({ n: `${i}${j}`, i, j, d: distancia({ lon, lat }, { lon: e.lon, lat: e.lat }) }); }
    const v = L.sort((a, b) => a.d - b.d).slice(0, 6).filter(q => q.d < Math.atan(Math.hypot(...A)) + .45), parado = Math.abs(e.vl) < .5;
    if (parado && t - ultimaTroca > 90 && pedindo < 2) for (const q of v) if (!quadros.has(q.n)) {
      const k = { usado: t, pronto: 0 }; quadros.set(q.n, k); pedindo++; ultimaTroca = t;
      imagem(`${C.zoom}-${q.n}.webp`).then(i => window.createImageBitmap ? createImageBitmap(i) : i).then(i => { pedindo--; if (!e.viva) return; k.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, k.tex); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i); k.sobra = 4 / i.width; gl.activeTexture(gl.TEXTURE0); k.pronto = performance.now(); i.close && i.close(); }).catch(() => { pedindo--; k.falhou = true; setTimeout(() => quadros.get(q.n) === k && quadros.delete(q.n), 15000); });
      break;
    }
    v.forEach(q => { const k = quadros.get(q.n); if (k) k.usado = t; });
    if (quadros.size > 10) { const [n, k] = [...quadros].filter(x => x[1].pronto).sort((a, b) => a[1].usado - b[1].usado)[0] || []; if (n && k.usado < t) { gl.deleteTexture(k.tex); quadros.delete(n); } }
    return v.map(q => ({ ...q, k: quadros.get(q.n) })).filter(q => q.k && q.k.pronto);
  };
  const e = { lon: C.inicio * G, lat: -8 * G, vl: 0, va: 0, zoom: 1, raio: 0, viva: true, indo: null, mudou: true };
  const abre = () => { const A = tela.clientWidth / tela.clientHeight || 1, m = Math.tan((A < 1 ? 62 : 84) * G / 2) / e.zoom; return A < 1 ? [m, m / A] : [m, m / A]; };
  const limite = () => Math.max(0, 77 * G - Math.atan(abre()[1]));
  const segura = () => { const m = limite(); if (Math.abs(e.lat) > m) { e.lat = Math.sign(e.lat) * m; e.va = 0; } };
  // ponto da tela para direção e o contrário
  const direcao = (x, y) => { const a = abre(); let X = (x / tela.clientWidth * 2 - 1) * a[0], Y = (1 - y / tela.clientHeight * 2) * a[1], Z = 1; const n = Math.hypot(X, Y, Z); X /= n; Y /= n; Z /= n; const k = Math.cos(e.lat), s = Math.sin(e.lat); return { lon: Math.atan2(X, Z * k - Y * s) + e.lon, lat: Math.asin(Y * k + Z * s) }; };
  const naTela = (lon, lat) => { const a = abre(), d = perto(lon, e.lon), X = Math.sin(d) * Math.cos(lat), y0 = Math.sin(lat), z0 = Math.cos(d) * Math.cos(lat), k = Math.cos(e.lat), s = Math.sin(e.lat), Y = y0 * k - z0 * s, Z = z0 * k + y0 * s; if (Z < .05) return null; return { x: (X / Z / a[0] + 1) / 2 * tela.clientWidth, y: (1 - Y / Z / a[1]) / 2 * tela.clientHeight }; };
  const T0 = performance.now(); let antes = T0, nitidez = 2, medidos = 0, lentos = 0;
  const quadro = t => {
    if (!e.viva) return; requestAnimationFrame(quadro); if (document.hidden || !avisa.ativo()) { antes = t; return; }
    const dt = Math.min(.25, (t - antes) / 1000); antes = t;
    if (e.indo) { e.vl = e.va = 0; const k = 1 - Math.exp(-dt * 6); e.lon += perto(e.indo.lon, e.lon) * k; e.lat += (e.indo.lat - e.lat) * k; e.zoom += (e.indo.zoom - e.zoom) * k; if (Math.abs(perto(e.indo.lon, e.lon)) < .002 && Math.abs(e.indo.zoom - e.zoom) < .01) e.indo = null; }
    else if (!dedos.size) { e.lon += e.vl * dt; e.lat += e.va * dt; const f = Math.exp(-dt * 4); e.vl *= f; e.va *= f; } segura();
    if (dt < .2 && ++medidos > 60) { if (dt > .042) lentos++; if (medidos > 160) { if (lentos > 55 && nitidez > .8) nitidez = Math.min(nitidez, devicePixelRatio) * .75; medidos = lentos = 0; } }   // aparelho mais simples: menos pontos por quadro
    const D = Math.min(nitidez, devicePixelRatio), w = Math.round(tela.clientWidth * D), h = Math.round(tela.clientHeight * D); if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; }
    gl.useProgram(pr); gl.disable(gl.BLEND); gl.bindBuffer(gl.ARRAY_BUFFER, tri); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); if (pu > 0) gl.disableVertexAttribArray(pu);
    const finos = alta(t), onde = new Float32Array(24); for (let k = 0; k < 6; k++) { const q = finos[k]; gl.activeTexture(gl.TEXTURE1 + k); gl.bindTexture(gl.TEXTURE_2D, q ? q.k.tex : fotoBase); gl.uniform1i(U('q' + k), k + 1); if (q) onde.set([q.i / 8, q.j / 4, q.k.sobra, Math.min(1, (t - q.k.pronto) / 250)], k * 4); }
    gl.uniform4fv(U('onde'), onde); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fotoBase); gl.uniform1i(U('foto'), 0);
    gl.viewport(0, 0, w, h); const s = (t - T0) / 1000; e.raio *= Math.exp(-dt * 5);
    const lz = luzes(C.luzes, s); gl.uniform4fv(U('luz'), lz.flatMap(z => [z.lon * G, z.lat * G, z.raio * G, z.forca])); gl.uniform4fv(U('cor'), lz.flatMap(z => [...z.cor, 1]));
    gl.uniform4fv(U('tv'), (C.tv || [0, 900, 1, 1]).map(v => v * G)); gl.uniform4fv(U('janela'), (C.janela || [0, 900, 1, 1]).map(v => v * G));
    gl.uniform2f(U('olho'), e.lon, e.lat); gl.uniform2f(U('abre'), ...abre()); gl.uniform1f(U('t'), s % 900); gl.uniform1f(U('raio'), e.raio); gl.uniform1f(U('lat'), LAT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (pecas.length) { gl.useProgram(pp); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enableVertexAttribArray(pu); gl.uniform2f(PU.olho, e.lon, e.lat); gl.uniform2f(PU.abre, ...abre()); gl.uniform1f(PU.raio, e.raio); gl.uniform1i(PU.foto, 0);
      for (const c of pecas) { gl.bindBuffer(gl.ARRAY_BUFFER, c.bf); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(pu, 2, gl.FLOAT, false, 20, 12); gl.bindTexture(gl.TEXTURE_2D, c.tex); gl.uniform3f(PU.tom, ...c.tom); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
    avisa.quadro && avisa.quadro();
  };
  // dedo: um gira, dois aproximam; toque curto escolhe
  const dedos = new Map(); let ini = null, vao = 0;
  tela.addEventListener('pointerdown', v => { try { tela.setPointerCapture(v.pointerId); } catch (_) {} dedos.set(v.pointerId, [v.clientX, v.clientY]); e.vl = e.va = 0; e.indo = null; ini = dedos.size === 1 ? { x: v.clientX, y: v.clientY, t: performance.now(), foi: false } : null; vao = 0; });
  tela.addEventListener('pointermove', v => {
    const a = dedos.get(v.pointerId); if (!a) return; const dx = v.clientX - a[0], dy = v.clientY - a[1]; dedos.set(v.pointerId, [v.clientX, v.clientY]);
    if (dedos.size === 2) { const [p, q] = [...dedos.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (vao) e.zoom = Math.max(1, Math.min(4, e.zoom * d / vao)); vao = d; return; }
    if (ini && Math.hypot(v.clientX - ini.x, v.clientY - ini.y) > 9) ini.foi = true; if (ini && !ini.foi) return;
    const r = abre(), kx = 2 * r[0] / tela.clientWidth, ky = 2 * r[1] / tela.clientHeight; e.lon -= dx * kx; e.lat += dy * ky; segura(); e.vl = .7 * e.vl - .3 * dx * kx * 60; e.va = .7 * e.va + .3 * dy * ky * 60;
  });
  const solta = v => { if (!dedos.delete(v.pointerId)) return; const r = tela.getBoundingClientRect(); if (v.type === 'pointerup' && ini && !ini.foi && performance.now() - ini.t < 600) { e.vl = e.va = 0; avisa.toque(direcao(v.clientX - r.left, v.clientY - r.top)); } ini = null; vao = 0; };
  tela.addEventListener('pointerup', solta); tela.addEventListener('pointercancel', solta);
  tela.addEventListener('wheel', v => { v.preventDefault(); e.indo = null; e.zoom = Math.max(1, Math.min(4, e.zoom * Math.exp(-v.deltaY * .001))); }, { passive: false });
  requestAnimationFrame(quadro);
  return { e, naTela, girar: (a, b) => { e.indo = { lon: e.lon + a * G, lat: Math.max(-limite(), Math.min(limite(), e.lat + b * G)), zoom: e.zoom }; }, olhar: (lon, lat, zoom = 1) => { e.indo = { lon, lat, zoom }; }, raio: () => { e.raio = 1; setTimeout(() => { e.raio = .8; }, 190); }, fechar: () => { e.viva = false; const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }, quadros };
}
export const distancia = (a, b) => Math.acos(Math.min(1, Math.sin(a.lat) * Math.sin(b.lat) + Math.cos(a.lat) * Math.cos(b.lat) * Math.cos(a.lon - b.lon)));
// onde a direção encosta no cômodo (chão, teto ou parede) e em que ponto da vista de cima isso aparece, em %
export function naPlanta(lon, lat, M) {
  const d = [Math.sin(lon) * Math.cos(lat), Math.cos(lon) * Math.cos(lat), Math.sin(lat)], o = M.olho; let k = 1e9;
  M.sala.forEach((m, i) => { if (d[i] > 1e-6) k = Math.min(k, (m - o[i]) / d[i]); else if (d[i] < -1e-6) k = Math.min(k, -o[i] / d[i]); });
  return pontoPlanta(o.map((v, i) => v + d[i] * k), M);
}
export const pontoPlanta = ([x, y, z], M) => { const f = M.lente / M.sensor / (M.altura - z); return { x: 50 + (y - M.sala[1] / 2) * f * 100, y: 50 + (x - M.sala[0] / 2) * f * 100 * .75 }; };
