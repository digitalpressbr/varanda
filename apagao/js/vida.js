// O que se mexe nos cômodos: chuva no vidro, água, fogo, torneira, pêndulo, ventilador, barco e TV. O mesmo desenho serve para o giro de 360 graus e para a imagem da partida.
// Tudo é medido em graus. No giro, x = lado e y = altura. Na imagem da partida, a largura vale 60 e a altura 80 (y para baixo é negativo).
// ef: [tipo, x, y, raio x, raio y, força]
export const TIPO = { fogo: 1, chama: 2, torneira: 3, pendulo: 4, ventilador: 5, barco: 6, tv: 7 };
const QU = [1, .75, .42], VM = [1, .25, .15], FR = [.6, .85, 1.1], z = (tipo, lon, lat, raio, cor = QU) => ({ tipo, lon, lat, raio, cor });
export const GIRO = {
  sala: [['fogo', 91, -15.2, 3.3, 3.6, 1]], cozinha: [['torneira', -1.47, -16.3, .36, 5.9, 1]], adega: [['chama', 115.8, -17.4, .8, 1.5, 1]], estufa: [],
  relogios: [['pendulo', 2.5, -10.8, 3.7, 10.8, 1.3]], revelacao: [['ventilador', -96.1, 4.8, 2.75, 2.75, 1]], garagem: [['barco', 87, -27, 36, 13, .4]], sotao: [['chama', 0, -24.3, 1.7, 3.8, 1]]
};
export const IMAGEM = {
  sala: { ef: [['tv', 45.8, -44, 3.1, 2.3, 1]], luzes: [z('abajur', 6.3, -42.7, 15), z('tv', 45.8, -44, 11, FR)] },
  cozinha: { ef: [['torneira', 42.72, -40.4, .2, 2.4, 1]], luzes: [z('abajur', 35, -17, 16)] },
  adega: { ef: [], luzes: [z('abajur', 36.6, -19.5, 20)] },
  estufa: { ef: [], luzes: [z('abajur', 43.3, -24.5, 13)] },
  relogios: { ef: [['pendulo', 35.6, -43.5, 1.45, 6, .5]], luzes: [z('abajur', 50.2, -36.3, 11)] },
  revelacao: { ef: [['ventilador', 31.76, -32.57, 2.35, 2.35, 1]], luzes: [z('abajur', 37.7, -7.5, 20, VM), z('abajur', 13.4, -24.7, 9, VM)] },
  garagem: { ef: [['barco', 39.6, -58.4, 14, 9, .3]], luzes: [z('fogo', 37.1, -24.1, 14)] },
  sotao: { ef: [['chama', 40.5, -48.4, .85, 1.8, 1]], luzes: [z('fogo', 40.3, -49.5, 17)] }
};
export const efeitos = L => { const a = new Float32Array(16), b = new Float32Array(8); (L || []).slice(0, 4).forEach(([t, x, y, rx, ry, f], k) => { a.set([x, y, rx, ry], k * 4); b.set([TIPO[t], f], k * 2); }); return [a, b]; };
// brilho das luzes: a chama treme, a lâmpada velha falha de vez em quando, a TV oscila
export function luzes(L, s) {
  const ch = Math.sin(s * 11) * .5 + Math.sin(s * 17.3) * .3 + Math.sin(s * 5.1) * .4, falha = Math.sin(s * .9) > .985 || Math.sin(s * 2.7 + 1) > .996 ? -.42 : 0;
  return [...L, ...Array(4).fill({ tipo: '', lon: 0, lat: 900, raio: 1, cor: [0, 0, 0] })].slice(0, 4).map(z => ({ ...z, forca: z.tipo === 'fogo' ? .16 * ch : z.tipo === 'abajur' ? falha + .02 * ch : z.tipo ? .05 * Math.sin(s * 23) : 0 }));
}
export const GLSL = `uniform sampler2D vida;uniform vec4 ef[4];uniform vec2 tp[4];
float ru(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float rv(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ru(i),ru(i+vec2(1.,0.)),f.x),mix(ru(i+vec2(0.,1.)),ru(i+1.),f.x),f.y);}
vec3 pingos(vec2 p,float e){vec2 a=vec2(1.15,4.2)*e;float c=floor(p.x/a.x),h=ru(vec2(c,3.7));p.y+=t*(.45+.6*h)*e+h*37.;vec2 id=vec2(c,floor(p.y/a.y)),s=vec2(fract(p.x/a.x)-.5,fract(p.y/a.y));
float n=ru(id+1.3),m=ru(id+7.1);if(n<.3)return vec3(0.);float k=fract(t*(.09+.12*m)+n*7.),y=.14+.62*(smoothstep(0.,.78,k)-smoothstep(.78,1.,k));
vec2 d=(s-vec2((m-.5)*.5+.07*sin(p.y*2.3/e+n*20.),y))*a/e;float r=.13+.12*m,g=smoothstep(r,r*.35,length(d*vec2(1.,.72))),w=smoothstep(r*.75,0.,abs(d.x))*smoothstep(1.,y,s.y)*step(y,s.y);
return vec3(-d*g*2.6*e+vec2(-d.x*w*1.4*e,0.),g*(.35+.9*smoothstep(-r,r,d.y))+w*.3);}
float riscos(vec2 p){p.x+=p.y*.1;vec2 g=vec2(p.x*2.1,p.y*.16+t*(3.2+1.6*ru(vec2(floor(p.x*2.1),1.))));float n=ru(floor(g));return step(.72,n)*smoothstep(.5,.1,abs(fract(g.x)-.5))*smoothstep(0.,.5,fract(g.y))*smoothstep(1.,.6,fract(g.y));}
// devolve quanto a imagem anda naquele ponto; clarao multiplica a cor e chama soma por cima
vec2 mexe(vec2 p,vec3 m,out float clarao,out vec3 chama){vec2 o=vec2(0.);clarao=1.;chama=vec3(0.);
if(m.r>.02){vec3 a=pingos(p,1.5),b=pingos(p*1.07+vec2(31.,9.),.85);o+=(a.xy+b.xy)*m.r;clarao+=m.r*(.95*a.z+.6*b.z+.28*riscos(p));}
if(m.g>.02){float a=rv(p*vec2(.55,1.7)+vec2(t*.35,t*.5)),b=rv(p*vec2(1.3,3.6)-vec2(t*.55,-t*.4));o+=m.g*vec2(b-.5,(a-.5)*1.3+(b-.5)*.6)*.5;clarao+=m.g*((a-.5)*.55+.8*smoothstep(.72,.95,b*.6+a*.4)+.35*riscos(p*1.6));}
if(m.b>.02)clarao+=m.b*.5*(riscos(p)+.7*riscos(p*1.8+5.));
for(int i=0;i<4;i++){float k=tp[i].x,F=tp[i].y;if(k<.5)continue;vec2 r=ef[i].zw,q=(p-ef[i].xy)/r;if(abs(q.x)>1.||abs(q.y)>1.)continue;float b=smoothstep(1.,.6,abs(q.x))*smoothstep(1.,.7,abs(q.y)),y=q.y*.5+.5;
if(k<1.5){float n=rv(vec2(q.x*2.6,y*2.6-t*1.9)),v=rv(vec2(q.x*5.5+9.,y*5.-t*3.4)),c=n*.62+v*.38;o+=b*y*vec2(c-.5,n-.5)*r*vec2(.9,.75);clarao+=b*(c-.5)*.7;
float l=smoothstep(.02,.34,c*1.25-y*1.05-abs(q.x)*.62+.02)*smoothstep(0.,.22,y)*b;chama+=l*mix(vec3(.95,.26,.04),vec3(1.,.66,.24),smoothstep(.3,.8,l*c*1.5))*.55*F;
vec2 f=vec2(q.x*4.,y*2.2-t*.55);float z=ru(floor(f)+3.);vec2 e=fract(f)-vec2(.3+.4*z,.5);chama+=step(.8,z)*smoothstep(.11,.0,length(e*vec2(r.x*.5,r.y*.9)/r.y))*vec3(1.,.5,.15)*b*(1.-y);}
else if(k<2.5){float a=rv(vec2(t*2.3,3.)),c=rv(vec2(t*5.2,y*2.-t*2.));o+=b*y*vec2((a-.5)*1.1+(c-.5)*.5,(c-.5)*.35)*r*vec2(.42,.3);clarao+=b*((a-.5)*.3+(c-.5)*.3);}
else if(k<3.5){float s=t*(5.+3.*(1.-y)),n=rv(vec2(q.x*1.2+3.,(p.y*9./r.y)+s*2.)),v=rv(vec2(7.,p.y*3.2/r.y+s*.9));o.x+=(v-.5)*r.x*.7*(1.-y)*b;float j=smoothstep(.55,.1,abs(q.x))*smoothstep(1.,.93,q.y);clarao+=j*(n-.42)*1.5;chama+=j*smoothstep(.72,.95,n)*vec3(.3,.36,.42);
float u=smoothstep(-.8,-1.,q.y)*smoothstep(1.,.2,abs(q.x));chama+=u*step(.6,ru(floor(vec2(p.x*9./r.x,t*13.))))*vec3(.22,.27,.3);}
else if(k<4.5){float g=1.-y;float h=F*sin(t*3.14159)*g*g*smoothstep(1.,.9,abs(q.y));o.x+=clamp(p.x-h,ef[i].x-r.x*.9,ef[i].x+r.x*.9)-p.x;}
else if(k<5.5){float l=length(q);if(l<1.){o=vec2(l,-1.);}}
else if(k<6.5){float s=sin(t*.9)*.7+sin(t*1.43+1.)*.3;vec2 e=vec2(1.-smoothstep(.45,1.,length(q)));o+=e*vec2(sin(t*.61)*.35,s+q.x*.5*sin(t*.77))*F;}
else{float n=ru(floor(q*vec2(46.,34.))+floor(t*18.));clarao*=.72+.55*n;clarao*=1.-.3*smoothstep(.12,0.,abs(fract(q.y*.5+t*.13)-.5));}}
return o;}
// pás do ventilador: gira em torno do centro, com borrão
vec2 pas(vec2 p,float g){for(int i=0;i<4;i++)if(tp[i].x>4.5&&tp[i].x<5.5){vec2 q=p-ef[i].xy;if(length(q/ef[i].zw)<1.){float a=t*9.+g,c=cos(a),s=sin(a);return ef[i].xy+vec2(q.x*c-q.y*s,q.x*s+q.y*c);}}return p;}
bool gira(vec2 p){for(int i=0;i<4;i++)if(tp[i].x>4.5&&tp[i].x<5.5&&length((p-ef[i].xy)/ef[i].zw)<1.)return true;return false;}
`;
