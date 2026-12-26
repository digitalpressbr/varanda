// Cômodo em 360 graus: girar, achar pista escondida, marcar com alfinete e ver de cima. Os números da câmera vêm de fontes/sala3d/sala.py
const PI = Math.PI, G = PI / 180, LAT = PI * 1344 / 2970;               // a foto cobre 360 graus e LAT para cima e para baixo
const VS = 'attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;varying vec2 q;uniform sampler2D foto;uniform vec2 olho,abre;uniform float t,raio,lat;uniform vec4 luz[4];uniform vec4 cor[4];uniform vec4 janela;uniform vec4 tv;
float ru(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 d=normalize(vec3(q.x*abre.x,q.y*abre.y,1.));float c=cos(olho.y),s=sin(olho.y);d=vec3(d.x,d.y*c+d.z*s,d.z*c-d.y*s);
float la=asin(d.y),lo=atan(d.x,d.z)+olho.x;lo=mod(lo+3.14159265,6.2831853)-3.14159265;vec2 u=vec2(lo/6.2831853+.5,.5-la/(2.*lat));
vec3 f=texture2D(foto,u).rgb;float g=1.;vec3 soma=vec3(0.);
for(int i=0;i<4;i++){float dx=mod(lo-luz[i].x+3.14159265,6.2831853)-3.14159265;float r=length(vec2(dx*cos(la),la-luz[i].y))/luz[i].z;soma+=f*cor[i].rgb*exp(-r*r)*luz[i].w;}
vec2 v=(vec2(lo,la)-tv.xy)/tv.zw;if(abs(v.x)<1.&&abs(v.y)<1.){float n=ru(floor(v*vec2(90.,70.))+floor(t*18.));f*=.72+.55*n;f*=1.-.3*smoothstep(.12,0.,abs(fract(v.y*.5+t*.13)-.5));}
vec2 w=(vec2(lo,la)-janela.xy)/janela.zw;float jan=smoothstep(1.,.9,abs(w.x))*smoothstep(1.,.9,abs(w.y));
soma+=raio*(f*.9+jan*smoothstep(.05,.3,f.b)*vec3(.3,.38,.5));
f+=soma;f*=1.-.28*dot(q,q)*.5;gl_FragColor=vec4(f,1.);}`;
const perto = (a, b) => { const d = (a - b + PI) % (2 * PI); return (d < 0 ? d + 2 * PI : d) - PI; };
const imagem = u => new Promise((ok, nao) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => nao(new Error('Não abriu ' + u)); i.src = u; });

export async function abrirComodo(tela, C, avisa) {
  const gl = tela.getContext('webgl', { antialias: false, alpha: false }); if (!gl) throw new Error('Este aparelho não abre o giro de 360 graus.');
  const foto = await imagem(C.foto), maior = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const L = Math.min(foto.width, maior, 6144), base = document.createElement('canvas'); base.width = L; base.height = Math.round(foto.height * L / foto.width);
  const c = base.getContext('2d'); c.drawImage(foto, 0, 0, L, base.height);
  for (const p of C.pistas) {                                            // as pistas entram na própria foto, então giram junto
    const i = await imagem(p.img), w = p.tam * G / (2 * PI) * L, h = w * i.height / i.width; c.save(); c.translate((p.lon * G / (2 * PI) + .5) * L, (.5 - p.lat * G / (2 * LAT)) * base.height);
    c.rotate((p.gira || 0) * G); c.scale(1, p.achata || 1);
    const r = document.createElement('canvas'); r.width = i.width; r.height = i.height; const d = r.getContext('2d'); d.drawImage(i, 0, 0); d.globalCompositeOperation = 'source-atop'; d.fillStyle = p.sombra; d.fillRect(0, 0, r.width, r.height);   // escurece para combinar com a luz do lugar
    if (p.chao) { c.save(); c.scale(1, .22); c.beginPath(); c.arc(0, h * p.chao / .22, w * .6, 0, 7); const g = c.createRadialGradient(0, h * p.chao / .22, 0, 0, h * p.chao / .22, w * .6); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fill(); c.restore(); }
    c.drawImage(r, -w / 2, -h / 2, w, h); c.restore();
  }
  const pr = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(pr, o); }
  gl.linkProgram(pr); gl.useProgram(pr); const U = n => gl.getUniformLocation(pr, n);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, base); base.width = 1;
  const e = { lon: C.inicio * G, lat: -8 * G, vl: 0, va: 0, zoom: 1, raio: 0, viva: true, indo: null, mudou: true };
  const abre = () => { const A = tela.clientWidth / tela.clientHeight || 1, m = Math.tan((A < 1 ? 62 : 84) * G / 2) / e.zoom; return A < 1 ? [m, m / A] : [m, m / A]; };
  const limite = () => Math.max(0, 77 * G - Math.atan(abre()[1]));
  const segura = () => { const m = limite(); if (Math.abs(e.lat) > m) { e.lat = Math.sign(e.lat) * m; e.va = 0; } };
  // ponto da tela para direção e o contrário
  const direcao = (x, y) => { const a = abre(); let X = (x / tela.clientWidth * 2 - 1) * a[0], Y = (1 - y / tela.clientHeight * 2) * a[1], Z = 1; const n = Math.hypot(X, Y, Z); X /= n; Y /= n; Z /= n; const k = Math.cos(e.lat), s = Math.sin(e.lat); return { lon: Math.atan2(X, Z * k - Y * s) + e.lon, lat: Math.asin(Y * k + Z * s) }; };
  const naTela = (lon, lat) => { const a = abre(), d = perto(lon, e.lon), X = Math.sin(d) * Math.cos(lat), y0 = Math.sin(lat), z0 = Math.cos(d) * Math.cos(lat), k = Math.cos(e.lat), s = Math.sin(e.lat), Y = y0 * k - z0 * s, Z = z0 * k + y0 * s; if (Z < .05) return null; return { x: (X / Z / a[0] + 1) / 2 * tela.clientWidth, y: (1 - Y / Z / a[1]) / 2 * tela.clientHeight }; };
  const T0 = performance.now(); let antes = T0;
  const quadro = t => {
    if (!e.viva) return; requestAnimationFrame(quadro); if (document.hidden || !avisa.ativo()) { antes = t; return; }
    const dt = Math.min(.25, (t - antes) / 1000); antes = t;
    if (e.indo) { const k = 1 - Math.exp(-dt * 6); e.lon += perto(e.indo.lon, e.lon) * k; e.lat += (e.indo.lat - e.lat) * k; e.zoom += (e.indo.zoom - e.zoom) * k; if (Math.abs(perto(e.indo.lon, e.lon)) < .002 && Math.abs(e.indo.zoom - e.zoom) < .01) e.indo = null; }
    else if (!dedos.size) { e.lon += e.vl * dt; e.lat += e.va * dt; const f = Math.exp(-dt * 4); e.vl *= f; e.va *= f; } segura();
    const D = Math.min(2, devicePixelRatio), w = Math.round(tela.clientWidth * D), h = Math.round(tela.clientHeight * D); if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; }
    gl.viewport(0, 0, w, h); const s = (t - T0) / 1000, ch = Math.sin(s * 11) * .5 + Math.sin(s * 17.3) * .3 + Math.sin(s * 5.1) * .4, falha = Math.sin(s * .9) > .985 || Math.sin(s * 2.7 + 1) > .996 ? -.42 : 0; e.raio *= Math.exp(-dt * 5);
    const lz = C.luzes; gl.uniform4fv(U('luz'), lz.flatMap(z => [z.lon * G, z.lat * G, z.raio * G, z.tipo === 'fogo' ? .16 * ch : z.tipo === 'abajur' ? falha + .02 * ch : .05 * Math.sin(s * 23)])); gl.uniform4fv(U('cor'), lz.flatMap(z => [...z.cor, 1]));
    gl.uniform4f(U('tv'), C.tv.lon * G, C.tv.lat * G, C.tv.w * G, C.tv.h * G); gl.uniform4f(U('janela'), C.janela.lon * G, C.janela.lat * G, C.janela.w * G, C.janela.h * G);
    gl.uniform2f(U('olho'), e.lon, e.lat); gl.uniform2f(U('abre'), ...abre()); gl.uniform1f(U('t'), s % 100); gl.uniform1f(U('raio'), e.raio); gl.uniform1f(U('lat'), LAT);
    gl.drawArrays(gl.TRIANGLES, 0, 3); avisa.quadro && avisa.quadro();
  };
  // dedo: um gira, dois aproximam; toque curto escolhe
  const dedos = new Map(); let ini = null, vao = 0;
  tela.addEventListener('pointerdown', v => { try { tela.setPointerCapture(v.pointerId); } catch (_) {} dedos.set(v.pointerId, [v.clientX, v.clientY]); e.vl = e.va = 0; e.indo = null; ini = dedos.size === 1 ? { x: v.clientX, y: v.clientY, t: performance.now(), foi: false } : null; vao = 0; });
  tela.addEventListener('pointermove', v => {
    const a = dedos.get(v.pointerId); if (!a) return; const dx = v.clientX - a[0], dy = v.clientY - a[1]; dedos.set(v.pointerId, [v.clientX, v.clientY]);
    if (dedos.size === 2) { const [p, q] = [...dedos.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (vao) e.zoom = Math.max(1, Math.min(3, e.zoom * d / vao)); vao = d; return; }
    if (ini && Math.hypot(v.clientX - ini.x, v.clientY - ini.y) > 9) ini.foi = true; if (ini && !ini.foi) return;
    const r = abre(), kx = 2 * r[0] / tela.clientWidth, ky = 2 * r[1] / tela.clientHeight; e.lon -= dx * kx; e.lat += dy * ky; segura(); e.vl = .7 * e.vl - .3 * dx * kx * 60; e.va = .7 * e.va + .3 * dy * ky * 60;
  });
  const solta = v => { if (!dedos.delete(v.pointerId)) return; const r = tela.getBoundingClientRect(); if (v.type === 'pointerup' && ini && !ini.foi && performance.now() - ini.t < 600) { e.vl = e.va = 0; avisa.toque(direcao(v.clientX - r.left, v.clientY - r.top)); } ini = null; vao = 0; };
  tela.addEventListener('pointerup', solta); tela.addEventListener('pointercancel', solta);
  tela.addEventListener('wheel', v => { v.preventDefault(); e.indo = null; e.zoom = Math.max(1, Math.min(3, e.zoom * Math.exp(-v.deltaY * .001))); }, { passive: false });
  requestAnimationFrame(quadro);
  return { e, naTela, girar: (a, b) => { e.indo = { lon: e.lon + a * G, lat: Math.max(-limite(), Math.min(limite(), e.lat + b * G)), zoom: e.zoom }; }, olhar: (lon, lat, zoom = 1) => { e.indo = { lon, lat, zoom }; }, raio: () => { e.raio = 1; setTimeout(() => { e.raio = .8; }, 190); }, fechar: () => { e.viva = false; } };
}
export const distancia = (a, b) => Math.acos(Math.min(1, Math.sin(a.lat) * Math.sin(b.lat) + Math.cos(a.lat) * Math.cos(b.lat) * Math.cos(a.lon - b.lon)));
// onde a direção encosta no cômodo (chão, teto ou parede) e em que ponto da vista de cima isso aparece, em %
export function naPlanta(lon, lat, M) {
  const d = [Math.sin(lon) * Math.cos(lat), Math.cos(lon) * Math.cos(lat), Math.sin(lat)], o = M.olho; let k = 1e9;
  M.sala.forEach((m, i) => { if (d[i] > 1e-6) k = Math.min(k, (m - o[i]) / d[i]); else if (d[i] < -1e-6) k = Math.min(k, -o[i] / d[i]); });
  return pontoPlanta(o.map((v, i) => v + d[i] * k), M);
}
export const pontoPlanta = ([x, y, z], M) => { const f = M.lente / M.sensor / (M.altura - z); return { x: 50 + (y - M.sala[1] / 2) * f * 100, y: 50 + (x - M.sala[0] / 2) * f * 100 * .75 }; };
