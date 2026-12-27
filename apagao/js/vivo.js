// A imagem do cômodo na partida, viva: chuva no vidro, água correndo, chama. Fica por cima da foto comum; se o aparelho não der conta, a foto continua lá.
import { GLSL, IMAGEM, efeitos, luzes } from './vida.js';
const VS = 'attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;varying vec2 q;uniform sampler2D foto;uniform vec2 corte;uniform float t;uniform vec4 luz[4];uniform vec4 cor[4];
${GLSL}
vec2 uv(vec2 p){return vec2(p.x/60.,-p.y/80.);}
void main(){vec2 u=.5+vec2(q.x,-q.y)*corte*.5,p=vec2(u.x*60.,-u.y*80.);float br;vec3 ch;vec3 f;
if(gira(p)){f=vec3(0.);for(int i=0;i<6;i++)f+=texture2D(foto,uv(pas(p,float(i)*.13))).rgb/6.;br=1.;ch=vec3(0.);}
else{vec2 o=mexe(p,texture2D(vida,u).rgb,br,ch);f=texture2D(foto,uv(p+o)).rgb;}
f=f*br+ch;vec3 s=vec3(0.);for(int i=0;i<4;i++){float r=length(p-luz[i].xy)/luz[i].z;s+=f*cor[i].rgb*exp(-r*r)*luz[i].w;}gl_FragColor=vec4(f+s,1.);}`;
const abre = u => new Promise((ok, nao) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nao; i.src = u; });
let tela, gl, pr, U = {}, T = [], atual = null, vez = 0, rodando = false, escala = 1, lentos = 0, medidos = 0;
function liga() {
  if (gl !== undefined) return gl; tela = document.createElement('canvas'); tela.id = 'vivo'; gl = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : tela.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true }); if (!gl) return gl = null;
  tela.addEventListener('webglcontextlost', () => { tela.remove(); gl = null; atual = null; });
  pr = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(o)); return gl = null; } gl.attachShader(pr, o); }
  gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  for (const n of ['foto', 'vida', 'corte', 't', 'luz', 'cor', 'ef', 'tp']) U[n] = gl.getUniformLocation(pr, n);
  for (const k of [0, 1]) { T[k] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, T[k]); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); }
  gl.uniform1i(U.foto, 0); gl.uniform1i(U.vida, 1); return gl;
}
export async function mostra(lugar, camada, foto) {
  const n = ++vez, C = IMAGEM[lugar]; if (!C || !liga()) { atual = null; return; }
  const [f, m] = await Promise.all([abre(foto), lugar === 'revelacao' ? null : abre(`img/vida2-${lugar}.webp`).catch(() => null)]).catch(() => []); if (!f || n !== vez || !gl) return;
  gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, f);
  gl.activeTexture(gl.TEXTURE1); if (m) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, m); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
  const [a, b] = efeitos(C.ef); gl.uniform4fv(U.ef, a); gl.uniform2fv(U.tp, b); atual = { C, camada, L: f.width, A: f.height }; desenha(performance.now()); camada.append(tela); if (!rodando) { rodando = true; requestAnimationFrame(passo); }
}
const T0 = performance.now(); let antes = 0;
function passo(t) {
  if (!atual || !gl) { rodando = false; return; } requestAnimationFrame(passo);
  if (document.hidden || document.getElementById('comodo') || document.getElementById('video') || !document.getElementById('cena').classList.contains('oculto')) { antes = t; medidos = lentos = 0; return; }
  const espera = document.body.classList.contains('escuro') ? 62 : 30; if (t - antes < espera) return;
  if (espera < 40 && t - antes < 400 && ++medidos > 20) { if (t - antes > 52) lentos++; if (medidos > 60) { const pesado = lentos > 22; medidos = lentos = 0; if (pesado && escala > .45) escala *= .72; else if (pesado) { tela.remove(); gl = null; atual = null; rodando = false; return; } } }   // aparelho mais simples: menos pontos por quadro e, se ainda pesar, fica a foto parada
  antes = t; desenha(t);
}
function desenha(t) {
  const { C, camada, L, A } = atual, w = camada.clientWidth, h = camada.clientHeight; if (!w || !h) return; const k = Math.max(w / L, h / A), cw = Math.min(1, w / (L * k)), ch = Math.min(1, h / (A * k)), n = Math.min(1, k * Math.min(2, devicePixelRatio)) * escala, x = Math.round(L * cw * n), y = Math.round(A * ch * n);
  if (tela.width !== x || tela.height !== y) { tela.width = x; tela.height = y; } gl.viewport(0, 0, x, y); const s = (t - T0) / 1000, z = luzes(C.luzes, s);
  gl.uniform2f(U.corte, cw, ch); gl.uniform1f(U.t, s % 900); gl.uniform4fv(U.luz, z.flatMap(i => [i.lon, i.lat, i.raio, i.forca])); gl.uniform4fv(U.cor, z.flatMap(i => [...i.cor, 1])); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
