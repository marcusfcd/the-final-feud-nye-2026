// Nico's animation rig: every frame is his real photo, warped per pixel on the GPU.
// Nothing about his face is redrawn. Coordinates are photo pixels (1212 x 1297).
export type Anim =
  | 'idle' | 'celebrate' | 'dance' | 'laugh' | 'gasp' | 'shake' | 'facepalm' | 'confused' | 'clap' | 'bow'
  | 'sleep' | 'bark' | 'jump' | 'nervous' | 'moustache' | 'lookBoard' | 'lookLeft' | 'lookRight' | 'lookAudience'
  | 'cheer' | 'surprised' | 'nod' | 'sass' | 'enter' | 'mic';
export const ANIMS: Anim[] = ['celebrate', 'dance', 'laugh', 'gasp', 'shake', 'facepalm', 'confused', 'clap', 'bow', 'sleep', 'bark', 'jump',
  'nervous', 'moustache', 'lookBoard', 'lookLeft', 'lookRight', 'lookAudience', 'cheer', 'surprised', 'nod', 'sass', 'mic', 'enter'];
export type Costume = 'tux' | 'silver' | 'velvet' | 'party' | 'disco' | 'sparkle' | 'shades' | 'glasses' | 'finale';
export const COSTUMES: { id: Costume; name: string }[] = [
  { id: 'tux', name: 'Pink tux' }, { id: 'silver', name: 'Silver sequins' }, { id: 'velvet', name: 'Black velvet' },
  { id: 'party', name: 'Party hat' }, { id: 'disco', name: 'Disco jacket' }, { id: 'sparkle', name: 'Sparkle bow tie' },
  { id: 'shades', name: 'Sunglasses' }, { id: 'glasses', name: '2027 glasses' }, { id: 'finale', name: 'Finale crown' }];
const SUIT: Record<Costume, number> = { tux: 0, silver: 1, velvet: 2, party: 0, disco: 3, sparkle: 4, shades: 0, glasses: 4, finale: 1 };

const W = 1212, H = 1297;
// Visible world window (photo space). Room above for hats and jumping.
export const VIEW = { x: 20, y: -290, w: 1180, h: 1340 };

const VS = `attribute vec2 p; uniform vec4 view; varying vec2 w; void main(){ w=view.xy+vec2(p.x*.5+.5,.5-p.y*.5)*view.zw; gl_Position=vec4(p,0.,1.);} `;
const COMMON = `precision highp float; varying vec2 w;
uniform float t,tilt,turnX,turnY,hx,hy,breathe,brow,browIn,lid,squint,eyeX,eyeY,wide,mouth,smile,stache,earL,earR,tail,bodyRot,squash,stepL,stepR,noLeg,wink;
uniform vec2 body;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float g(vec2 p,vec2 c,vec2 r){vec2 d=(p-c)/r;return exp(-dot(d,d));}
vec2 unbody(vec2 p){ p-=body; vec2 o=vec2(690.,1240.); p=o+rot(bodyRot)*(p-o); p.y=o.y+(p.y-o.y)/squash; p.x=o.x+(p.x-o.x)*sqrt(squash); return p; }
float headW(vec2 p){ return 1.-smoothstep(440.,740.,p.y); }
vec2 unhead(vec2 p){ float k=headW(p); vec2 o=vec2(715.,560.); vec2 q=p-vec2(hx,hy)*k; return o+rot(tilt*k)*(q-o); }
`;
const FS = COMMON + `uniform sampler2D img,mask; uniform float suit;
float h1(float n){return fract(sin(n)*43758.5453);} float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
vec4 T(vec2 p){ vec2 u=p/vec2(${W}.,${H}.); if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) return vec4(0.); return texture2D(img,u); }
vec3 hsv(float h,float s,float v){return v*mix(vec3(1.),clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.),s);}
vec3 outfit(vec3 c,vec2 p){
  vec3 m=texture2D(mask,p/vec2(${W}.,${H}.)).rgb; float any=m.r+m.g+m.b; if(any<.01) return c;
  float v=max(c.r,max(c.g,c.b)); float sh=clamp(v/.9,0.,1.25);
  vec3 J=c,S=c,B=c;
  vec2 cell=floor(p/9.),f=fract(p/9.)-.5; float r=h2(cell); float dot_=smoothstep(.5,.3,length(f));
  float tw=pow(.5+.5*sin(t*2.2+r*40.+p.x*.02-p.y*.013),14.);
  float sheen=.5+.5*sin(p.x*.012+p.y*.02+tilt*9.+t*.35);
  if(suit>.5&&suit<1.5){ J=vec3(.84,.82,.93)*(.40+.8*sh*sh)*(.5+.55*r)*(.45+.75*dot_)+vec3(1.,.93,1.)*(tw*1.1+.16*sheen)*dot_; S=vec3(.13,.09,.16)*(.6+.9*sh*sh); B=vec3(1.,.06,.5)*(.35+.8*sh)*(.7+.4*r)+vec3(1.,.7,.9)*tw*.9; }
  else if(suit>1.5&&suit<2.5){ float k=sh*sh*sh; J=vec3(.055,.035,.075)+vec3(.20,.15,.26)*k*k*(.6+.5*sheen); S=vec3(.95,.93,.98)*(.42+.6*sh*sh); B=vec3(1.,.05,.48)*(.35+.85*sh); }
  else if(suit>2.5&&suit<3.5){ vec2 c2=floor(p/21.),f2=abs(fract(p/21.)-.5); float r2=h2(c2); float tile=smoothstep(.5,.44,max(f2.x,f2.y)); float fl=pow(.5+.5*sin(t*1.5+r2*30.+c2.x*.5),7.);
     vec3 tint=mix(vec3(.82,.8,.92),hsv(.82+.16*r2+.05*sin(t*.6+r2*9.),.55,1.),step(.45,r2)); J=tint*(.16+.55*r2*sh+.95*fl)*(.12+.88*tile)*(.5+.7*sh); S=vec3(.97,.05,.52)*(.4+.7*sh); B=vec3(.92,.9,.98)*(.3+.6*sh)+tw*.8; }
  else if(suit>4.5&&suit<5.5){ vec2 q=p/34.; vec2 ci=floor(q); float md=9.; for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){ vec2 c3=ci+vec2(float(i),float(j)); vec2 pt=c3+.5+.72*vec2(h2(c3)-.5,h2(c3+7.)-.5); float d=length(q-pt)*(1.+.35*sin(atan(q.y-pt.y,q.x-pt.x)*3.+h2(c3)*9.)); md=min(md,d); } float ring=smoothstep(.17,.22,md)*(1.-smoothstep(.36,.42,md)); vec3 lp=mix(vec3(.98,.64,.30),vec3(.72,.34,.10),1.-smoothstep(.16,.2,md)); lp=mix(lp,vec3(.10,.04,.03),ring); J=lp*(.4+.75*sh); S=vec3(.08,.03,.05)*(.6+sh); B=vec3(1.,.05,.5)*(.35+.85*sh); }
  else if(suit>5.5&&suit<6.5){ float st=smoothstep(.22,.28,abs(fract((p.x+p.y*.18)/38.)-.5)); vec3 sk=mix(vec3(.95,.86,.95),vec3(1.,.42,.70),st); J=sk*(.45+.65*sh*sh)+sheen*.10; S=J; B=vec3(1.,.95,1.)*(.4+.7*sh); }
  else if(suit>6.5&&suit<7.5){ float k=sh*sh; float seam=smoothstep(.45,.5,abs(fract(p.y/62.+.1*sin(p.x*.01))-.5)); J=vec3(.80,.79,.90)*(.30+.85*k)*(1.-.45*seam)+vec3(1.,.8,.95)*pow(sheen,6.)*.45; S=vec3(.55,.53,.66)*(.35+.8*k); B=vec3(1.,.08,.5)*(.4+.8*sh); }
  else if(suit>7.5&&suit<8.5){ float k=pow(.5+.5*sin(p.x*.045+p.y*.012+sin(p.y*.02)*1.4),2.); J=mix(vec3(.38,.35,.48),vec3(1.,.98,1.),k)*(.35+.8*sh)+tw*.5; S=vec3(.98,.05,.5)*(.4+.7*sh); B=vec3(1.)*(.35+.7*sh)+tw; }
  else if(suit>8.5&&suit<9.5){ float k=sh*sh*sh; J=vec3(.055,.035,.075)+vec3(.20,.15,.26)*k*k*(.6+.5*sheen); S=vec3(.95,.93,.98)*(.42+.6*sh*sh); B=vec3(.86,.84,.94)*(.35+.6*sh)*(.6+.5*r)+vec3(1.)*tw; }
  else if(suit>10.5){ float k=sh*sh*sh; J=vec3(.055,.035,.075)+vec3(.20,.15,.26)*k*k*(.6+.5*sheen); S=vec3(.95,.93,.98)*(.42+.6*sh*sh); B=vec3(.93,.91,.97)*(.55+.4*sh); }
  else if(suit>9.5){ J=c*(.75+.5*r)*(.6+.55*dot_)+vec3(1.,.7,.88)*tw*1.4; B=J; S=c*1.05; }
  else if(suit>3.5){ B=vec3(.86,.84,.94)*(.35+.6*sh)*(.55+.6*r)*(.5+.6*dot_)+vec3(1.,.9,1.)*tw*1.3; J=c+vec3(.10,.03,.07)*sheen*.6; }
  else { J=c*(1.+.10*(sheen-.5)); B=c*(1.+.16*(sheen-.5)); }
  vec3 o=c*(1.-clamp(any,0.,1.))+(J*m.r+S*m.g+B*m.b)/max(any,1.); return o; }
// closed / half-closed lid using the fur right above (or below) the eye
void eye(inout vec4 c,vec2 p,vec2 e,float sgn,float lid){
  vec2 d=(p-e)/vec2(39.,31.); float r=dot(d,d); if(r>1.45) return;
  float ed=1.-smoothstep(.78,1.4,r);
  float x=(p.x-e.x)/39.; float arc=(1.-x*x);
  float top=e.y-27.*arc-3., bot=e.y+21.*arc-1.;
  float y=mix(top-8.,bot+1.,lid)+ (h1(floor(p.x*.8))-.5)*1.6;
  if(lid>.02){ float cov=smoothstep(1.4,-1.4,p.y-y)*ed; vec4 f=T(vec2(p.x+sgn*2.,p.y-52.)); float shade=mix(1.,.80,smoothstep(14.,0.,y-p.y)); c=mix(c,vec4(f.rgb*shade,1.),cov*step(.5,f.a)); float ln=exp(-pow((p.y-y)/2.3,2.))*ed*smoothstep(0.,.35,lid)*(1.-smoothstep(.75,1.,abs(x))); c.rgb=mix(c.rgb,vec3(.07,.04,.05),ln*.92); }
  if(squint>.02){ float y2=mix(bot+9.,e.y-6.*arc+2.,squint)+(h1(floor(p.x*.8)+9.)-.5)*1.6; float cov=smoothstep(-1.4,1.4,p.y-y2)*ed; vec4 f=T(vec2(p.x,p.y+43.)); c=mix(c,vec4(f.rgb*.97,1.),cov); float ln=exp(-pow((p.y-y2)/2.2,2.))*ed*(1.-smoothstep(.75,1.,abs(x))); c.rgb=mix(c.rgb,vec3(.10,.05,.05),ln*.7); }
}
void main(){
  vec2 p=unbody(w);
  // breathing: chest swells
  p.x-=(p.x-700.)*.012*breathe*g(p,vec2(700.,800.),vec2(420.,260.)); p.y+=5.*breathe*g(p,vec2(690.,640.),vec2(420.,220.));
  // stepping front paws; tucked away when he raises his arms
  float cut=1.; p.y+=stepL*smoothstep(950.,1170.,p.y)*step(385.,p.x)*step(p.x,600.)+stepR*smoothstep(950.,1170.,p.y)*step(740.,p.x);
  if(noLeg>.5&&p.y>930.&&p.x>372.){ float d=length((p-vec2(682.,930.))/vec2(306.,150.+10.*n1(p.x*.12))); cut=smoothstep(1.03,.95,d); }
  // tail wag
  float tw=smoothstep(235.,90.,p.x)*smoothstep(700.,780.,p.y)*(1.-smoothstep(930.,1000.,p.y)); vec2 tb=vec2(235.,860.); p=mix(p,tb+rot(tail)*(p-tb),tw);
  p=unhead(p);
  float hw=headW(p);
  // ears
  float eL=smoothstep(580.,440.,p.x)*smoothstep(230.,460.,p.y)*(1.-smoothstep(590.,740.,p.y)); vec2 a=vec2(505.,230.); p=mix(p,a+rot(earL)*(p-a),eL*.9);
  float eR=smoothstep(845.,975.,p.x)*smoothstep(220.,450.,p.y)*(1.-smoothstep(570.,720.,p.y)); a=vec2(905.,220.); p=mix(p,a+rot(earR)*(p-a),eR*.9);
  // 2.5D head turn: the muzzle travels further than the skull
  vec2 tr=vec2(turnX,turnY); p-=tr*(g(p,vec2(718.,350.),vec2(165.,150.))*1.0+g(p,vec2(705.,230.),vec2(230.,190.))*.45)*hw;
  // smile / frown at the mouth corners, cheeks follow
  p.y+=smile*(g(p,vec2(636.,428.),vec2(38.,42.))+g(p,vec2(806.,426.),vec2(38.,42.))); p.y+=smile*.35*(g(p,vec2(600.,350.),vec2(60.,60.))+g(p,vec2(840.,345.),vec2(60.,60.)));
  // moustache wiggle
  float sw=g(p,vec2(726.,388.),vec2(92.,30.)); vec2 mc=vec2(725.,380.); p=mix(p,mc+rot(stache)*(p-mc),sw); p.y+=abs(stache)*16.*sw;
  // brows
  float bl=g(p,vec2(605.,188.),vec2(52.,30.)), br=g(p,vec2(792.,176.),vec2(52.,30.)); p.y+=brow*(bl+br); p.y+=browIn*(g(p,vec2(645.,200.),vec2(30.,30.))+g(p,vec2(752.,192.),vec2(30.,30.)));
  // mouth
  vec4 c; float x=(p.x-721.)/92.; bool inside=false; float X=clamp(abs(x),0.,1.);
  float lip=399.+34.*x*x - smile*.5*x*x + (n1(p.x*.55)-.5)*4.; float open=mouth*46.*pow(max(0.,1.-X*X),.6);
  vec2 q=p; float feather=1.;
  if(mouth>.01&&X<1.25){
    float lower=lip+open; float fall=mouth*46.*pow(max(0.,1.-min(1.,X/1.25)*min(1.,X/1.25)),.8)*(1.-smoothstep(lip+40.,lip+185.,p.y));
    if(p.y>lip&&p.y<lower+3.) { inside=true; feather=smoothstep(-1.5,2.5,p.y-lip)*smoothstep(3.,-1.5,p.y-lower); }
    if(p.y>=lip) q.y=max(p.y-fall,lip+1.);
  }
  // eyes: glance, widen
  vec2 e1=vec2(607.,239.),e2=vec2(791.,227.);
  float k1=g(q,e1,vec2(26.,21.)),k2=g(q,e2,vec2(26.,21.)); q-=vec2(eyeX,eyeY)*(k1+k2);
  float w1=g(q,e1,vec2(46.,40.)),w2=g(q,e2,vec2(46.,40.)); q-=(q-e1)*wide*w1; q-=(q-e2)*wide*w2;
  c=T(q); vec3 src=c.a>0.?c.rgb:vec3(0.); src=outfit(src,q); c.rgb=src;
  eye(c,q,e1,1.,lid); eye(c,q,e2,-1.,max(lid,wink));
  if(inside){ float d=(p.y-lip)/max(open,1.); vec3 m=mix(vec3(.10,.01,.03),vec3(.26,.03,.07),d); float tg=smoothstep(.30,.62,d-.25*x*x+.12*sin(t*7.)*mouth)*(1.-smoothstep(.55,.78,X)); m=mix(m,vec3(.93,.38,.47)*(.72+.35*d)*(1.-.25*exp(-pow(x*14.,2.))),tg); c.rgb=mix(c.rgb,m,feather); }
  // soft pink rim light so he sits in the studio
  float al=T(q+vec2(-9.,-7.)).a, ar=T(q+vec2(9.,-7.)).a; c.rgb+=vec3(1.,.18,.6)*(1.-al)*.35*c.a+vec3(.85,.85,1.)*(1.-ar)*.35*c.a;
  c.a*=cut; gl_FragColor=vec4(c.rgb*c.a,c.a);
}`;
const FA = COMMON + `uniform sampler2D img; uniform vec4 box; void main(){ vec2 p=unhead(unbody(w)); p-=vec2(turnX,turnY)*box.w*.0; vec2 u=(p-vec2(${VIEW.x}.,${VIEW.y}.)-vec2(turnX,turnY)*box.x)/vec2(${VIEW.w}.,${VIEW.h}.); if(u.x<0.||u.y<0.||u.x>1.||u.y>1.||w.y>720.) discard; gl_FragColor=texture2D(img,u);} `;
const FP = `precision highp float; varying vec2 w; uniform sampler2D img; uniform vec4 paw; uniform vec2 size; void main(){ vec2 d=w-paw.xy; float c=cos(paw.z),s=sin(paw.z); d=mat2(c,-s,s,c)*d; vec2 u=vec2(.5,.34)+d/size/paw.w; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) discard; vec4 k=texture2D(img,u); gl_FragColor=vec4(k.rgb*k.a,k.a);} `;

const UN = ['t', 'tilt', 'turnX', 'turnY', 'hx', 'hy', 'breathe', 'brow', 'browIn', 'lid', 'squint', 'eyeX', 'eyeY', 'wide', 'mouth', 'smile', 'stache', 'earL', 'earR', 'tail', 'bodyRot', 'squash', 'suit', 'stepL', 'stepR', 'noLeg', 'wink'] as const;
export type Pose = Record<typeof UN[number], number> & { bx: number; by: number; pl: number[]; pr: number[]; mic: number };
const S = Math.sin, PI = Math.PI;
const ease = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const env = (u: number, a = .15, b = .2) => ease(u / a) * ease((1 - u) / b);

// Each animation adds to the pose. u = 0..1 progress, s = seconds, k = intensity
const DEF: Record<Anim, [number, (P: Pose, u: number, s: number, e: number) => void]> = {
  idle: [1, () => {}],
  celebrate: [3.4, (P, u, s, e) => { const b = Math.abs(S(s * 7.5)); P.by -= 78 * b * e; P.squash *= 1 + (.05 * b - .035 * (1 - b)) * e; P.tilt += .13 * S(s * 7.5) * e; P.mouth += .75 * e; P.smile += 16 * e; P.squint += .5 * e; P.earL -= .3 * b * e; P.earR += .3 * b * e; P.tail += .4 * S(s * 22) * e; P.brow += 9 * e; paws(P, e, 345, 500 + 40 * S(s * 15), 1030, 500 - 40 * S(s * 15), -.42, .42); }],
  dance: [5, (P, u, s, e) => { const q = s * PI * 2; P.bx += 62 * S(q) * e; P.bodyRot += .07 * S(q) * e; P.tilt += -.17 * S(q + .4) * e; P.by -= 30 * Math.abs(S(q * 2)) * e; P.smile += 14 * e; P.squint += .45 * e; P.mouth += (.25 + .2 * S(q * 2)) * e; P.earL += .22 * S(q * 2) * e; P.earR += .22 * S(q * 2) * e; P.tail += .4 * S(s * 18) * e; paws(P, e, 350, 575 + 75 * S(q), 1030, 575 - 75 * S(q), -.45, .45); }],
  laugh: [2.8, (P, u, s, e) => { const q = S(s * 24); P.hy += 9 * q * e; P.tilt += (-.10 + .02 * q) * e; P.turnY -= 16 * e; P.mouth += (.7 + .22 * q) * e; P.squint += .85 * e; P.smile += 18 * e; P.by += 5 * q * e; P.earL += .1 * q * e; P.earR -= .1 * q * e; }],
  gasp: [2.4, (P, u, s, e) => { P.wide += .28 * e; P.mouth += .95 * e; P.brow += 20 * e; P.hy -= 20 * e; P.turnY -= 12 * e; P.squash *= 1 + .035 * e; P.earL -= .28 * e; P.earR += .28 * e; P.hx += 1.6 * S(s * 50) * e; paws(P, e, 545, 610, 905, 610, .35, -.35); }],
  shake: [2.4, (P, u, s, e) => { const q = S(s * 7.5); P.turnX += 52 * q * e; P.hx += 16 * q * e; P.earL += .26 * S(s * 7.5 - .9) * e; P.earR += .26 * S(s * 7.5 - .9) * e; P.lid += .38 * e; P.smile -= 9 * e; P.browIn += 7 * e; P.turnY += 12 * e; }],
  facepalm: [2.9, (P, u, s, e) => { P.lid += 1 * e; P.turnY += 26 * e; P.hy += 22 * e; P.tilt += .10 * e; P.smile -= 10 * e; P.turnX += 8 * S(s * 5) * e; P.pl = [672, 322 + (1 - e) * 1100, .16, e > .01 ? 1.5 : 0]; }],
  confused: [2.6, (P, u, s, e) => { P.tilt += .24 * e; P.brow += 8 * e; P.browIn += 8 * e; P.eyeX += 6 * e; P.eyeY -= 4 * e; P.earR += .28 * e; P.stache += .05 * S(s * 6) * e; }],
  clap: [2.8, (P, u, s, e) => { const q = .5 + .5 * S(s * 17); P.smile += 13 * e; P.squint += .35 * e; P.hy += 5 * q * e; paws(P, e, 575 + 95 * (1 - q) * -1, 690, 865 + 95 * (1 - q), 690, .30, -.30); }],
  bow: [2.6, (P, u, s, e) => { P.hy += 128 * e; P.turnY += 58 * e; P.lid += .95 * e; P.squash *= 1 - .055 * e; P.earL += .16 * e; P.earR -= .16 * e; P.pl = [560, 760 + (1 - e) * 500, .55, 1]; }],
  sleep: [5, (P, u, s, e) => { P.lid += e; P.tilt += .17 * e + .02 * S(s * 1.6) * e; P.hy += (34 + 8 * S(s * 1.6)) * e; P.turnY += 20 * e; P.mouth += (.14 + .12 * S(s * 1.6)) * e; P.breathe += S(s * 1.6) * 1.6 * e; if (u > .9) { P.wide += .2; } }],
  bark: [1.3, (P, u, s, e) => { const q = Math.pow(Math.max(0, S(s * 10)), 2); P.mouth += .95 * q * e; P.turnY -= 26 * q * e; P.hy -= 16 * q * e; P.squash *= 1 + .02 * q; P.earL -= .25 * q; P.earR += .25 * q; P.brow += 6 * e; }],
  jump: [1.9, (P, u, s, e) => { const q = Math.max(0, S(u * PI * 2 - .4)); P.by -= 160 * Math.pow(q, .8); P.squash *= 1 + .06 * q - .05 * (1 - q) * e; P.mouth += .6 * e; P.smile += 14 * e; P.earL -= .5 * q; P.earR += .5 * q; paws(P, e, 345, 500, 1030, 500, -.45, .45); }],
  nervous: [3, (P, u, s, e) => { P.hx += 2.6 * S(s * 44) * e; P.eyeX += 9 * S(s * 5) * e; P.brow += 9 * e; P.browIn += 12 * e; P.smile -= 8 * e; P.stache += .05 * S(s * 38) * e; P.wide += .12 * e; P.earL += .12 * e; P.earR -= .12 * e; }],
  moustache: [2.8, (P, u, s, e) => { P.stache += .11 * S(s * 11) * e; P.lid += .3 * e; P.tilt -= .07 * e; P.browIn -= 4 * e; P.smile += 8 * e; P.eyeX += 5 * e; P.pr = [856 + 6 * S(s * 11), 462 + (1 - e) * 1000, -.40, .92]; }],
  lookBoard: [2.6, (P, u, s, e) => { P.turnX += 40 * e; P.eyeX += 9 * e; P.eyeY -= 4 * e; P.tilt += .05 * e; P.earL += .08 * e; }],
  lookLeft: [2.2, (P, u, s, e) => { P.turnX -= 44 * e; P.eyeX -= 9 * e; P.tilt -= .05 * e; }],
  lookRight: [2.2, (P, u, s, e) => { P.turnX += 44 * e; P.eyeX += 9 * e; P.tilt += .05 * e; }],
  lookAudience: [2, (P, u, s, e) => { P.brow += 9 * e; P.wide += .07 * e; P.hy -= 6 * e; }],
  cheer: [2.6, (P, u, s, e) => { P.by -= 34 * Math.abs(S(s * 9)) * e; P.mouth += .7 * e; P.smile += 15 * e; P.squint += .3 * e; P.tail += .4 * S(s * 20) * e; P.pr = [1025, 490 + 40 * S(s * 12) + (1 - e) * 900, .42 + .12 * S(s * 12), 1.1]; }],
  surprised: [1.8, (P, u, s, e) => { P.wide += .24 * e; P.brow += 17 * e; P.mouth += .4 * e; P.hy -= 13 * e; P.earL -= .2 * e; P.earR += .2 * e; }],
  nod: [1.6, (P, u, s, e) => { P.turnY += 26 * S(s * 9) * e; P.hy += 8 * S(s * 9) * e; P.smile += 10 * e; }],
  sass: [2.6, (P, u, s, e) => { P.tilt -= .13 * e; P.lid += .45 * e; P.eyeX -= 8 * e; P.browIn += 4 * e; P.brow += 5 * e; P.smile += 5 * e; }],
  mic: [4, (P, u, s, e) => { P.mic = Math.max(P.mic, e); }],
  enter: [2.6, (P, u, s) => { const k = ease(u / .55); P.by += (1 - k) * 1200; if (u > .5) { const v = (u - .5) / .5; P.squash *= 1 + .09 * S(v * 16) * (1 - v); P.smile += 14; P.tilt += .1 * S(v * 9) * (1 - v); P.brow += 10 * (1 - v); } }],
};
function paws(P: Pose, e: number, lx: number, ly: number, rx: number, ry: number, la: number, ra: number) {
  P.pl = [lx, ly + (1 - e) * 900, la, 1.12]; P.pr = [rx, ry + (1 - e) * 900, ra, 1.12];
}

function shader(gl: WebGLRenderingContext, fs: string) {
  const mk = (ty: number, src: string) => { const s = gl.createShader(ty)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s; };
  const p = gl.createProgram()!; gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
  const cache: Record<string, WebGLUniformLocation | null> = {};
  return { p, u: (n: string) => (n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(p, n))) };
}

/** Accessories are drawn as original vector art, then attached rigidly to the head. */
function drawAccessory(costume: string): HTMLCanvasElement {
  const c = document.createElement('canvas'); const q = .8; c.width = VIEW.w * q; c.height = VIEW.h * q; const g = c.getContext('2d')!;
  g.scale(q, q); g.translate(-VIEW.x, -VIEW.y);
  const lin = (x0: number, y0: number, x1: number, y1: number, st: [number, string][]) => { const l = g.createLinearGradient(x0, y0, x1, y1); st.forEach(s => l.addColorStop(...s)); return l; };
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const chrome = (x0: number, y0: number, x1: number, y1: number) => lin(x0, y0, x1, y1, [[0, '#fff'], [.28, '#b9b4c9'], [.46, '#f7f3ff'], [.6, '#7d7691'], [.8, '#e9e4f5'], [1, '#a59dba']]);
  if (costume === 'party') {
    g.save(); g.translate(694, 128); g.rotate(-.09); g.shadowColor = 'rgba(30,0,30,.45)'; g.shadowBlur = 18; g.shadowOffsetY = 8;
    const cone = new Path2D('M-128 6 Q0 52 128 6 L10 -292 Q0 -304 -10 -292 Z'); g.fillStyle = lin(-128, 0, 128, 0, [[0, '#a8005c'], [.32, '#ff3fa4'], [.5, '#ff8ccb'], [.72, '#f0127f'], [1, '#8a004c']]); g.fill(cone); g.shadowColor = 'transparent';
    g.save(); g.clip(cone); for (let i = 0; i < 6; i++) { g.strokeStyle = chrome(-120, 0, 120, 0); g.lineWidth = 17; g.beginPath(); g.moveTo(-170, 20 - i * 62); g.quadraticCurveTo(0, 74 - i * 62, 170, -40 - i * 62); g.stroke(); }
    for (let i = 0; i < 420; i++) { g.fillStyle = rnd() > .5 ? 'rgba(255,255,255,.85)' : 'rgba(255,190,225,.8)'; const r = rnd() * 2.6 + .5; g.beginPath(); g.arc(rnd() * 260 - 130, 40 - rnd() * 330, r, 0, 7); g.fill(); } g.restore();
    for (let i = 0; i < 90; i++) { const a = rnd() * PI * 2, r = 26 + rnd() * 26; g.strokeStyle = ['#fff', '#d9d4e6', '#ff7cc0'][i % 3]; g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, -296); g.lineTo(S(a) * r, -296 - Math.cos(a) * r); g.stroke(); }
    for (let i = 0; i < 150; i++) { const x = -132 + 264 * rnd(), y = 6 + 23 * (1 - (x / 128) ** 2); g.strokeStyle = ['#fff', '#cfc8de', '#f5f0ff'][i % 3]; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 26 - 13, y + rnd() * 26 - 12); g.stroke(); }
    g.restore();
  }
  if (costume === 'shades') {
    g.save(); g.translate(699, 233); g.rotate(-.065); g.shadowColor = 'rgba(20,0,10,.5)'; g.shadowBlur = 14; g.shadowOffsetY = 9;
    const lens = (sx: number) => new Path2D(`M${sx * 16} -34 L${sx * 172} -46 Q${sx * 182} -44 ${sx * 178} -26 Q${sx * 164} 58 ${sx * 92} 56 Q${sx * 30} 54 ${sx * 16} -34Z`);
    for (const sx of [-1, 1]) { g.fillStyle = '#ff2f98'; g.fill(lens(sx)); }
    g.shadowColor = 'transparent'; g.fillStyle = '#ff2f98'; g.fillRect(-22, -36, 44, 15);
    for (const sx of [-1, 1]) { g.save(); g.translate(sx * 94, 2); g.scale(.86, .8); g.translate(-sx * 94, -2); g.fillStyle = lin(0, -50, 0, 60, [[0, '#0c0412'], [.6, '#3a0b3d'], [1, '#a81a78']]); g.fill(lens(sx)); g.clip(lens(sx)); g.fillStyle = 'rgba(255,255,255,.30)'; g.beginPath(); g.moveTo(sx * 94 - 50, -60); g.lineTo(sx * 94 - 14, -60); g.lineTo(sx * 94 - 56, 70); g.lineTo(sx * 94 - 92, 70); g.fill(); g.restore(); }
    g.restore();
  }
  if (costume === 'glasses') {
    g.save(); g.translate(699, 214); g.rotate(-.065); g.shadowColor = 'rgba(20,0,10,.5)'; g.shadowBlur = 12; g.shadowOffsetY = 8; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    // Frames: "2 0 2 7" with the two eyes looking through round openings
    g.lineWidth = 19; for (const x of [-92, 92]) { g.strokeStyle = chrome(x - 60, -60, x + 60, 60); g.beginPath(); g.ellipse(x, 20, 58, 53, 0, 0, 7); g.stroke(); }
    g.strokeStyle = chrome(-40, 0, 40, 0); g.lineWidth = 13; g.beginPath(); g.moveTo(-36, 12); g.quadraticCurveTo(0, -8, 36, 12); g.stroke();
    g.font = '900 118px "Archivo Black", Outfit, sans-serif'; const N: [string, number, number][] = [['2', -152, -78], ['0', -52, -84], ['2', 52, -84], ['7', 152, -78]];
    for (const [ch, x, y] of N) { g.lineWidth = 15; g.strokeStyle = '#fff'; g.strokeText(ch, x, y); } g.shadowColor = 'transparent';
    for (const [ch, x, y] of N) { g.fillStyle = lin(0, -140, 0, -30, [[0, '#ff8ccb'], [.5, '#ff1f8f'], [1, '#a30059']]); g.fillText(ch, x, y); }
    for (let i = 0; i < 160; i++) { g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(rnd() * 400 - 200, -140 + rnd() * 115, rnd() * 1.8, 0, 7); g.globalCompositeOperation = 'source-atop'; g.fill(); g.globalCompositeOperation = 'source-over'; }
    g.restore();
  }
  if (costume === 'nightcap') {
    g.save(); g.translate(690, 118); g.rotate(-.08); g.shadowColor = 'rgba(30,0,30,.4)'; g.shadowBlur = 16; g.shadowOffsetY = 8; const cap = new Path2D('M-168 26 Q-150 -120 -20 -196 Q120 -262 238 -120 Q262 -66 246 -10 Q196 -96 120 -92 Q170 -40 168 26 Z'); g.fillStyle = lin(-160, -200, 200, 40, [[0, '#ffd1e8'], [.5, '#ff7dbd'], [1, '#d63b8c']]); g.fill(cap); g.shadowColor = 'transparent'; g.save(); g.clip(cap); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 13; for (let i = -6; i < 9; i++) { g.beginPath(); g.moveTo(i * 52, 60); g.quadraticCurveTo(i * 52 + 70, -90, i * 52 + 190, -260); g.stroke(); } g.restore();
    for (let i = 0; i < 170; i++) { const x = -176 + rnd() * 352, y = 26 + rnd() * 26 - 13 + 12 * (1 - (x / 170) ** 2); g.fillStyle = rnd() > .5 ? '#fff' : '#efe7f7'; g.beginPath(); g.arc(x, y, 8 + rnd() * 12, 0, 7); g.fill(); } for (let i = 0; i < 80; i++) { const a = rnd() * 7, r = rnd() * 30; g.fillStyle = rnd() > .5 ? '#fff' : '#e6dcf1'; g.beginPath(); g.arc(250 + S(a) * r, 8 + Math.cos(a) * r, 8 + rnd() * 8, 0, 7); g.fill(); } g.restore();
  }
  if (costume === 'tophat') {
    g.save(); g.translate(692, 112); g.rotate(-.07); g.shadowColor = 'rgba(30,0,30,.5)'; g.shadowBlur = 18; g.shadowOffsetY = 9; g.fillStyle = chrome(-210, 0, 210, 0); g.beginPath(); g.ellipse(0, 14, 214, 42, 0, 0, 7); g.fill(); g.shadowColor = 'transparent'; const b = new Path2D('M-128 8 L-140 -146 Q0 -176 140 -146 L128 8 Q0 44 -128 8Z'); g.fillStyle = lin(-146, 0, 146, 0, [[0, '#8a83a0'], [.18, '#f6f1ff'], [.34, '#a7a0bb'], [.55, '#ffffff'], [.78, '#968ead'], [1, '#d8d2e6']]); g.fill(b); g.fillStyle = '#d9d4ea'; g.beginPath(); g.ellipse(0, -148, 140, 22, 0, 0, 7); g.fill(); g.save(); g.clip(b); g.fillStyle = '#ff2f98'; g.fillRect(-160, -40, 320, 40); for (let i = 0; i < 380; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * .9})`; g.beginPath(); g.arc(rnd() * 300 - 150, -170 + rnd() * 190, rnd() * 2.2, 0, 7); g.fill(); } g.restore(); g.restore();
  }
  if (costume === 'specs') { g.save(); g.translate(699, 234); g.rotate(-.065); g.shadowColor = 'rgba(20,0,10,.45)'; g.shadowBlur = 10; g.shadowOffsetY = 6; g.lineWidth = 11; for (const x of [-93, 93]) { g.strokeStyle = chrome(x - 60, -50, x + 60, 50); g.beginPath(); g.roundRect(x - 60, -46, 120, 92, 34); g.stroke(); g.fillStyle = 'rgba(255,220,240,.10)'; g.fill(); } g.beginPath(); g.moveTo(-33, -8); g.quadraticCurveTo(0, -26, 33, -8); g.stroke(); g.beginPath(); g.moveTo(-153, -14); g.lineTo(-188, -24); g.moveTo(153, -14); g.lineTo(184, -26); g.stroke(); g.restore(); }
  if (costume === 'finale') {
    g.save(); g.translate(692, 104); g.rotate(-.06); g.shadowColor = 'rgba(30,0,30,.5)'; g.shadowBlur = 16; g.shadowOffsetY = 8;
    const back = new Path2D('M-150 -30 Q0 -72 150 -30 L150 0 Q0 -40 -150 0Z'); g.fillStyle = '#6f6884'; g.fill(back);
    const cr = new Path2D('M-158 26 L-182 -118 L-104 -52 L-62 -172 L0 -70 L62 -172 L104 -52 L182 -118 L158 26 Q0 74 -158 26Z'); g.fillStyle = chrome(-170, -150, 150, 60); g.fill(cr); g.shadowColor = 'transparent';
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.stroke(cr);
    g.save(); g.clip(cr); g.fillStyle = 'rgba(80,60,110,.28)'; g.fillRect(-200, 0, 400, 14); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(255,255,255,${rnd()})`; g.beginPath(); g.arc(rnd() * 370 - 185, rnd() * 230 - 170, rnd() * 2.2, 0, 7); g.fill(); } g.restore();
    const gem = (x: number, y: number, r: number, a: string, b: string) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r + 4, 0, 7); g.fill(); g.fillStyle = b; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = a; g.beginPath(); g.moveTo(x - r * .75, y - r * .3); g.lineTo(x, y - r * .85); g.lineTo(x + r * .75, y - r * .3); g.lineTo(x, y + r * .8); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x - r * .3, y - r * .4, r * .22, 0, 7); g.fill(); };
    gem(0, 18, 21, '#ff7cc6', '#d1006c'); gem(-76, 12, 14, '#fff', '#c9c2dc'); gem(76, 12, 14, '#fff', '#c9c2dc'); gem(-134, 0, 10, '#ff7cc6', '#d1006c'); gem(134, 0, 10, '#ff7cc6', '#d1006c');
    for (const [x, y] of [[-182, -122], [-62, -178], [62, -178], [182, -122]]) gem(x, y, 12, '#ff9fd6', '#f0127f'); g.restore();
  }
  return c;
}
function drawMic(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 240; c.height = 520; const g = c.getContext('2d')!; const l = g.createLinearGradient(80, 0, 160, 0); [[0, '#7d7691'], [.3, '#fff'], [.6, '#a59dba'], [1, '#5c5570']].forEach(([a, b]) => l.addColorStop(a as number, b as string));
  g.fillStyle = l; g.fillRect(104, 210, 32, 310); g.fillStyle = '#ff1f8f'; g.beginPath(); g.roundRect(78, 168, 84, 56, 14); g.fill(); g.fillStyle = l; g.beginPath(); g.ellipse(120, 100, 66, 80, 0, 0, 7); g.fill();
  g.save(); g.clip(); g.strokeStyle = 'rgba(50,30,70,.55)'; g.lineWidth = 3; for (let i = -10; i < 30; i++) { g.beginPath(); g.moveTo(i * 13, 0); g.lineTo(i * 13 + 90, 200); g.moveTo(i * 13 + 90, 0); g.lineTo(i * 13, 200); g.stroke(); } g.restore();
  g.fillStyle = '#ff5fb0'; g.fillRect(52, 92, 136, 15); return c;
}

export class NicoRig {
  private gl: WebGLRenderingContext; private base; private acc; private pawP; private tex: Record<string, { t: WebGLTexture; w: number; h: number }> = {};
  private raf = 0; private anim: Anim = 'idle'; private animT0 = 0; private prev: Anim = 'idle'; private prevT0 = 0; private nextBlink = 2; private blinkT = -9;
  private glanceT = 0; private glance = [0, 0]; private gCur = [0, 0]; private look = 0; private mouthCur = 0; private last = 0; private dead = false;
  talking = false; intensity = 1; suit: number | null = null; view: { x: number; y: number; w: number; h: number } = VIEW; private acc_: string | null = null; private custom?: (P: Pose) => void; private lastF = -9; costume: Costume = 'tux'; mood = 0; onReady?: () => void; ready = false; fps = 60; full = false;
  private accFor?: string; private accs: Record<string, HTMLCanvasElement> = {}; manual = false; private t0 = performance.now();
  constructor(private canvas: HTMLCanvasElement, private urls: { nico: string; mask: string; pawL: string; pawR: string }) {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl'); this.gl = gl;
    this.base = shader(gl, FS); this.acc = shader(gl, FA); this.pawP = shader(gl, FP);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0);
    for (const s of [this.base, this.acc, this.pawP]) gl.bindAttribLocation(s.p, 0, 'p'), gl.linkProgram(s.p);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.load();
  }
  private upload(k: string, src: TexImageSource & { width: number; height: number }, premul = false) {
    const gl = this.gl; const t = this.tex[k]?.t || gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premul);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); for (const [a, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, v);
    this.tex[k] = { t, w: src.width, h: src.height };
  }
  private async load() {
    const im = (u: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
    try {
      const [a, m, l, r] = await Promise.all([this.urls.nico, this.urls.mask, this.urls.pawL, this.urls.pawR].map(im)); if (this.dead) return;
      this.upload('nico', a); this.upload('mask', m); this.upload('pawL', l); this.upload('pawR', r); this.upload('mic', drawMic()); this.ready = true; this.onReady?.(); if (!this.manual) this.loop();
    } catch { if (!this.dead) setTimeout(() => this.load(), 1500); }
  }
  play(a: Anim) { const now = this.now(); this.prev = this.anim; this.prevT0 = this.animT0; this.anim = a in DEF ? a : 'idle'; this.animT0 = now; }
  lookAt(x: number) { this.look = x; }
  private now() { return (performance.now() - this.t0) / 1000; }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  private loop = () => { if (this.dead) return; this.raf = requestAnimationFrame(this.loop); const n = performance.now(); if (n - this.last < 1000 / this.fps - 3) return; const dt = Math.min(.1, (n - this.last) / 1000); this.last = n; this.draw(this.now(), dt); };
  private draw(t: number, dt: number) {
    const gl = this.gl, cv = this.canvas; const k = this.intensity;
    if (t > this.nextBlink) { this.blinkT = t; this.nextBlink = t + (Math.random() < .16 ? .28 : 1.8 + Math.random() * 4); }
    if (t > this.glanceT) { this.glanceT = t + 1.5 + Math.random() * 3.5; this.glance = Math.random() < .45 ? [0, 0] : [(Math.random() - .5) * 14, (Math.random() - .6) * 6]; }
    for (const i of [0, 1]) this.gCur[i] += (this.glance[i] - this.gCur[i]) * Math.min(1, dt * 14);
    const P: Pose = { t, tilt: .022 * S(t * .7) + .012 * S(t * 1.7), turnX: 9 * S(t * .43) + this.look * 26, turnY: 4 * S(t * .61), hx: 0, hy: 2.5 * S(t * 1.5), breathe: S(t * 1.9), brow: 2 * S(t * .5), browIn: 0, lid: 0, squint: 0, eyeX: this.gCur[0] + this.look * 6, eyeY: this.gCur[1], wide: 0, mouth: 0, smile: 6 + this.mood * 6, stache: .012 * S(t * 1.3), earL: .025 * S(t * 1.1), earR: .025 * S(t * 1.1 + 1), tail: .10 * S(t * 5), bodyRot: 0, squash: 1, suit: this.suit ?? SUIT[this.costume], stepL: 0, stepR: 0, noLeg: 0, wink: 0, bx: 0, by: 0, pl: [0, 0, 0, 0], pr: [0, 0, 0, 0], mic: 0 };
    const b = (t - this.blinkT) / .17; if (b < 1) P.lid = S(b * PI);
    const run = (a: Anim, t0: number, w: number) => { const [d, f] = DEF[a]; const s = t - t0, u = s / d; if (u >= 0 && u < 1) { const pl = P.pl, pr = P.pr; f(P, u, s, env(u) * k * w); if (w < .05) { P.pl = pl; P.pr = pr; } } return u < 1; };
    if (this.custom) this.custom(P); else { const fade = ease((t - this.animT0) / .18); if (fade < 1) run(this.prev, this.prevT0, 1 - fade); run(this.anim, this.animT0, 1); }
    const target = this.talking ? .16 + .34 * Math.abs(S(t * 11.3)) * (0.55 + .45 * S(t * 4.1 + 1)) + .12 * Math.abs(S(t * 19)) : 0; this.mouthCur += (target - this.mouthCur) * Math.min(1, dt * 24); P.mouth = Math.min(1, P.mouth + this.mouthCur * (1 - P.mouth));
    if (this.talking) { P.hy += 3 * S(t * 7); P.tilt += .018 * S(t * 3.3); P.brow += 4 * Math.max(0, S(t * 2.7)); }
    const cap = (v: number, m: number) => m * Math.tanh(v / m); P.earL = cap(P.earL, .13); P.earR = cap(P.earR, .13); P.tilt = cap(P.tilt, .17); P.lid = Math.min(1, Math.max(0, P.lid)); P.squint = Math.min(.92, P.squint) * (1 - P.lid); P.wide = Math.min(.32, P.wide);
    const r = cv.getBoundingClientRect(); void r; gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.activeTexture(gl.TEXTURE0);
    const setPose = (s: { u: (n: string) => WebGLUniformLocation | null }) => { for (const n of UN) gl.uniform1f(s.u(n), P[n]); gl.uniform2f(s.u('body'), P.bx, P.by); gl.uniform4f(s.u('view'), this.view.x, this.view.y, this.view.w, this.view.h); };
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(this.base.p); setPose(this.base); gl.bindTexture(gl.TEXTURE_2D, this.tex.nico.t); gl.uniform1i(this.base.u('img'), 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex.mask.t); gl.uniform1i(this.base.u('mask'), 1); gl.activeTexture(gl.TEXTURE0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const ac = this.acc_ ?? this.costume; if (['party', 'shades', 'glasses', 'finale', 'nightcap', 'tophat', 'specs'].includes(ac)) {
      if (this.accFor !== ac) { this.upload('acc', (this.accs[ac] ||= drawAccessory(ac)), true); this.accFor = ac; }
      gl.useProgram(this.acc.p); setPose(this.acc); gl.uniform4f(this.acc.u('box'), ['shades', 'glasses', 'specs'].includes(ac) ? .62 : .12, 0, 0, 0); gl.bindTexture(gl.TEXTURE_2D, this.tex.acc.t); gl.uniform1i(this.acc.u('img'), 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const paw = (key: string, a: number[], sz?: number[]) => { if (a[3] < .02 || a[1] > 1300) return; const T = this.tex[key]; gl.useProgram(this.pawP.p); gl.uniform4f(this.pawP.u('view'), this.view.x, this.view.y, this.view.w, this.view.h); gl.uniform4f(this.pawP.u('paw'), a[0] + P.bx, a[1] + P.by * .7, a[2], a[3]); gl.uniform2f(this.pawP.u('size'), sz?.[0] ?? T.w * 1.05, sz?.[1] ?? T.h * 1.05); gl.bindTexture(gl.TEXTURE_2D, T.t); gl.uniform1i(this.pawP.u('img'), 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    if (P.mic > .02) { paw('mic', [742, 640 + (1 - P.mic) * 800, .06, 1], [190, 412]); P.pl = [728, 905 + (1 - P.mic) * 500, .1, 1]; }
    if (!this.full) { paw('pawL', P.pl); paw('pawR', P.pr); }
  }
  /** Cinematics: draw one frame for an exact moment, so the show can be paused, resumed or joined halfway. */
  frame(t: number, custom: (P: Pose) => void, o: { suit: number; acc?: string; talk?: boolean }) { if (!this.ready) return false; this.custom = custom; this.suit = o.suit; this.acc_ = o.acc || 'none'; this.talking = !!o.talk; if (Math.abs(t - this.lastF) > 1) { this.nextBlink = t + 1; this.glanceT = t; } const dt = Math.max(.001, Math.min(.1, t - this.lastF)); this.lastF = t; this.draw(t, dt); return true; }
  /** Test hook: draw one exact moment of an animation. */
  still(a: Anim, sec: number, costume: Costume = 'tux', talking = false) { cancelAnimationFrame(this.raf); this.dead = true; this.costume = costume; this.nextBlink = 1e9; this.blinkT = -9; this.anim = a; this.prev = 'idle'; this.animT0 = 10; this.talking = talking; this.draw(10 + sec, .1); }
}
