/* What the graphics card runs for the opening. Light is counted as it is (twice as much light is twice the number) and
   becomes a grey of the screen only at the end; red holds the light, green the part of it that glows around itself. */

/** Where a point of the picture is on the screen: what is far follows the camera less. */
const PLACE = `
uniform vec2 uRest, uCam, uOrbit, uScreen, uShake;
uniform vec3 uLens; // zoom, points of the screen to one of the picture's, roll
vec2 turned(vec2 s, float a) { float c = cos(a), k = sin(a); return vec2(c * s.x - k * s.y, k * s.x + c * s.y); }
vec2 onScreen(vec2 p, float d) { return turned((p - mix(uRest, uCam, d) + (d - 1.) * uOrbit) * pow(uLens.x, d) * uLens.y, uLens.z) + uShake; }
vec4 clip(vec2 s) { return vec4(s.x * 2. / uScreen.x, -s.y * 2. / uScreen.y, 0., 1.); }
`;

/** `fine`: the sheet keeps any number; otherwise light up to 6 is squeezed into bytes. */
export const store = (fine: boolean) => (fine
  ? 'float keep(float x) { return x; }\nfloat back(float x) { return x; }\n'
  : 'float keep(float x) { return sqrt(clamp(x, 0., 6.) / 6.); }\nfloat back(float x) { return x * x * 6.; }\n');

const GIVE = `
out vec4 oC;
vec4 layer(float light, float glow, float a) { return vec4(keep(light) * a, keep(glow) * a, 0., a); }
vec4 shine(float light, float glow) { return vec4(keep(light), keep(glow), 0., 0.); }
float lin(float v) { return pow(v, 2.2); }
/** By night the darks of the picture sink and only what faces a light is left; by day it is the picture itself. */
float night(float b, float day) { return mix(pow(b, 1.42) * 1.35, b, day); }
`;

/** Up to four lamps: where, how far in front of the marble, how strong, how far they reach. */
const LAMPS = `
uniform vec4 uLamp[4];
uniform float uReach[4];
float near(int i, vec3 way) { float r = uReach[i]; float q = dot(way, way) / (r * r); return uLamp[i].w / (1. + q * (1. + q)); }
`;

export const MESH_V = `
layout(location = 0) in vec3 aP;
out vec2 vP;
${PLACE}
void main() { vP = aP.xy; gl_Position = clip(onScreen(aP.xy, aP.z)); }`;

export const WHOLE_V = `
out vec2 vU;
void main() { vec2 c = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vU = c * .5 + .5; gl_Position = vec4(c, 0., 1.); }`;

/** The sky covers the screen wherever the camera is: the way back from the screen to the picture. */
export const SKY_V = `
uniform float uDepth;
out vec2 vP;
${PLACE}
void main() {
  vec2 c = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  vec2 s = turned(c * uScreen * vec2(.5, -.5) - uShake, -uLens.z) / (pow(uLens.x, uDepth) * uLens.y);
  vP = s + mix(uRest, uCam, uDepth) - (uDepth - 1.) * uOrbit;
  gl_Position = vec4(c, 0., 1.);
}`;

export const SKY_F = `
in vec2 vP;
uniform sampler2D uStorm, uNoise;
uniform float uSky, uDrift;
uniform vec4 uFlash[3]; // x, y, power, reach
${GIVE}
float cloud(vec2 p) {
  vec2 q = p / vec2(2100., 1250.) + vec2(uDrift, uDrift * -.3);
  float w = texture(uNoise, q * .7 + .13).r - .5;
  q += vec2(w, -w * .6) * .3;
  float n = texture(uNoise, q).r * .56 + texture(uNoise, q * 2.7 + .37).r * .28 + texture(uNoise, q * 7.3 + .71).r * .16;
  return smoothstep(.33, .72, n);
}
void main() {
  vec2 at = clamp(vP, vec2(4., 4.), vec2(1445., 1950.));
  float rest = lin(texture(uStorm, vec2(at.x / 1449. * 362. / 786., at.y / 1956. * 489. / 762.)).r);
  float n = cloud(vP), light = rest * uSky * (.72 + .56 * n);
  for (int i = 0; i < 3; i++) {
    if (uFlash[i].z <= 0.) continue;
    vec2 way = vP - uFlash[i].xy; float far = length(way * vec2(1., 1.2)) / uFlash[i].w, g = uFlash[i].z * exp(-far * 2.1);
    float edge = clamp(.5 + (n - cloud(vP - normalize(way + .01) * 70.)) * 2.2, 0., 1.7);
    light += g * (.05 + n * edge);
  }
  // on a wide screen the picture ends in the dark, the sky together with the temple
  float side = 1. - smoothstep(150., 650., max(-vP.x, vP.x - 1449.));
  oC = layer(light * side * side, 0., 1.);
}`;
export const COPY_F = `
in vec2 vU;
uniform sampler2D uFrom;
out vec4 oC;
void main() { oC = texture(uFrom, vU); }`;

/** The picture's own lightning, from the clouds down. */
export const LIGHTNING_F = `
in vec2 vP;
uniform sampler2D uStorm, uLightning;
uniform vec4 uLit; // how far it has come, how bright its head is, the rest of it, how long the head is
${GIVE}
void main() {
  vec2 u = (vP - vec2(600., 430.)) / vec2(849., 1525.);
  float e = lin(texture(uLightning, u).r), late = uLit.x - texture(uStorm, vec2((362. + u.x * 424.) / 786., u.y)).r;
  e *= smoothstep(-.02, .02, late) * (uLit.z + uLit.y * e * exp(-max(late, 0.) / uLit.w));
  oC = shine(e, e);
}`;

/** The temple and the floor. Past the picture's sides it goes on as in a mirror, into the dark. */
export const TEMPLE_F = `
in vec2 vP;
uniform sampler2D uTemple, uEdge;
uniform float uAmbient, uBlur, uDay;
uniform vec4 uCut; // a column alone: its left side at two heights, how much of it
${LAMPS}${GIVE}
void main() {
  float a = vP.y > 1960. ? 1. : texture(uEdge, vec2(vP.x / 1449., (vP.y - 540.) / 1424.), uBlur * .6).r;
  if (uCut.w > 0.) a *= smoothstep(-1.2, 1.2, vP.x - mix(uCut.x, uCut.y, (vP.y - 1400.) / 500.));
  if (a <= 0.) discard;
  float floorish = smoothstep(1860., 1990., vP.y), b = lin(texture(uTemple, vec2(vP.x / 1449., (vP.y - 540.) / 2036.), uBlur * (1. - smoothstep(1880., 2150., vP.y))).r), light = uAmbient;
  b = night(b, uDay);
  for (int i = 0; i < 4; i++) if (uLamp[i].w > 0.) light += near(i, vec3((uLamp[i].xy - vP) * vec2(1., mix(1., 1.55, floorish)), uLamp[i].z + 120. * (1. - floorish))) * 1.25;
  float side = 1. - smoothstep(0., 560., max(-vP.x, vP.x - 1449.)), below = 1. - smoothstep(2560., 2740., vP.y);
  oC = layer(b * light * side * side * below, 0., a);
}`;

export const STATUE_F = `
in vec2 vP;
uniform sampler2D uStatue, uEdge, uRelief, uCracks;
uniform float uAmbient, uRim, uDay;
uniform vec4 uLit; // how far the charge has come, how bright its head is, the rest of it, how long the head is
${LAMPS}${GIVE}
void main() {
  vec2 u = (vP - vec2(280., 672.)) / vec2(840., 1576.);
  if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) discard;
  float a = texture(uEdge, u).r;
  if (a <= .002) discard;
  float b = lin(texture(uStatue, u).r), third = clamp(u.x, .002, .998) / 3.;
  vec3 n = vec3(texture(uRelief, vec2(third, u.y)).r, texture(uRelief, vec2(third + 1. / 3., u.y)).r, 0.) * 2.008 - 1.008;
  n.z = sqrt(max(.02, 1. - dot(n.xy, n.xy)));
  b = night(b, uDay);
  float box = smoothstep(1955., 1990., vP.y), moon = .16 + 1.35 * pow(clamp(dot(n, vec3(.64, -.52, .565)), 0., 1.), 1.5);
  float light = b * uAmbient * mix(mix(moon, 1., box * .7), 1., uDay);
  for (int i = 0; i < 4; i++) if (uLamp[i].w > 0.) {
    vec3 way = vec3(uLamp[i].xy - vP, uLamp[i].z);
    float turnedTo = clamp((dot(n, normalize(way)) + .12) / 1.12, 0., 1.);
    light += (b * .9 + .035) * near(i, way) * mix(pow(turnedTo, 1.35), .35 + .65 * turnedTo, box * .6);
  }
  light += uRim * pow(1. - n.z, 1.6) * (.25 + b) * (.4 + .6 * clamp(n.x * .8 - n.y * .7 + .4, 0., 1.));
  float e = lin(texture(uCracks, u).r), late = uLit.x - texture(uRelief, vec2(third + 2. / 3., u.y)).r;
  e *= smoothstep(-.006, .012, late) * (uLit.z + uLit.y * exp(-max(late, 0.) / uLit.w));
  oC = layer(light + e, e, a);
}`;

/** The bolt in the fist: it runs from the hand to both its ends. */
export const BOLT_F = `
in vec2 vP;
uniform sampler2D uBolt;
uniform vec4 uLit;
${GIVE}
void main() {
  vec2 u = (vP - vec2(780., 560.)) / vec2(460., 1140.);
  vec2 way = vP - vec2(1040., 1048.);
  float o = abs(dot(way, vec2(.26, -.966))) / 500. + abs(dot(way, vec2(.966, .26))) / 84., late = uLit.x - o;
  // fired, it is a blade: its own halo comes back as it cools down, and the burst goes only to what is already bright
  float e = lin(texture(uBolt, u).r), hot = exp(-max(late, 0.) / uLit.w);
  e *= smoothstep(-.12, .06, late) * (uLit.z * mix(1., min(1., e * 1.4), hot) + uLit.y * e * e * hot);
  oC = shine(e, e * .8);
}`;

/** A weight that can be thrown about: moved, turned around its middle, flipped like a coin. */
export const IRON_V = `
layout(location = 0) in vec2 aP;
uniform vec4 uBox, uMove; // left, top, width, height; moved across and up, angle, flip
uniform float uDepth;
out vec2 vP, vU;
${PLACE}
void main() {
  vU = aP; vec2 half_ = uBox.zw * .5;
  vP = uBox.xy + half_ + turned((aP * uBox.zw - half_) * vec2(1., uMove.w), uMove.z) + uMove.xy;
  gl_Position = clip(onScreen(vP, uDepth));
}`;
export const IRON_F = `
in vec2 vP, vU;
uniform sampler2D uIron, uEdge;
uniform vec4 uBox;
uniform vec2 uFrom;
uniform float uAmbient, uSeen, uDay;
${LAMPS}${GIVE}
void main() {
  vec2 u = (uFrom + clamp(vU * uBox.zw, vec2(.5), uBox.zw - .5)) / vec2(984., 532.);
  float a = texture(uEdge, u).r * uSeen;
  if (a <= .002) discard;
  float b = night(lin(texture(uIron, u).r), uDay), light = uAmbient, spark = 0.;
  for (int i = 0; i < 4; i++) if (uLamp[i].w > 0.) { float k = near(i, vec3(uLamp[i].xy - vP, uLamp[i].z)); light += k * 2.2; spark += k; }
  oC = layer(b * light + b * b * spark * 7., 0., a);
}`;

/** Lines of light: each piece knows when the light reaches its two ends. */
export const LINE_V = `
layout(location = 0) in vec2 aC;
layout(location = 1) in vec4 aA; // x, y, half its width, the second the light gets there
layout(location = 2) in vec4 aB;
layout(location = 3) in vec3 aD; // the depth of each end, brightness
uniform float uDense, uWide, uHalo;
out vec2 vQ;
flat out vec2 vA, vB;
flat out vec4 vK;
flat out float vI;
${PLACE}
void main() {
  vec2 a = onScreen(aA.xy, aD.x) * uDense, b = onScreen(aB.xy, aD.y) * uDense, w = max(vec2(aA.z * pow(uLens.x, aD.x), aB.z * pow(uLens.x, aD.y)) * uWide * uLens.y * uDense, .45);
  float r = max(w.x, w.y) * (1. + uHalo) + 1.5, l = length(b - a);
  vec2 x = l > .01 ? (b - a) / l : vec2(1., 0.), y = vec2(-x.y, x.x);
  vQ = mix(a, b, aC.x * .5 + .5) + x * aC.x * r + y * aC.y * r;
  vA = a; vB = b; vK = vec4(w, aA.w, aB.w); vI = aD.z;
  gl_Position = clip(vQ / uDense);
}`;
export const LINE_F = `
in vec2 vQ;
flat in vec2 vA, vB;
flat in vec4 vK;
flat in float vI;
uniform vec4 uLit; // how far it has come, how bright its head is, the rest of it, how long the head is
uniform float uHalo, uGlow, uSharp;
${GIVE}
void main() {
  vec2 l = vB - vA; float t = clamp(dot(vQ - vA, l) / max(dot(l, l), .001), 0., 1.), d = length(vQ - vA - l * t), w = mix(vK.x, vK.y, t), late = uLit.x - mix(vK.z, vK.w, t);
  float on = smoothstep(-uSharp, uSharp, late) * (uLit.z + uLit.y * exp(-max(late, 0.) / uLit.w)) * vI;
  float core = 1. - smoothstep(max(0., w - .7), w + .7, d), halo = uHalo > 0. ? exp(-d * d / (w * w * uHalo * uHalo * .16)) * .3 : 0.;
  float e = on * max(core, halo);
  if (e <= .0004) discard;
  oC = shine(e, e * uGlow);
}`;

/** Words, numbers and the point of the arrow, on the marble or in the air. */
export const TEXT_V = `
layout(location = 0) in vec3 aP;
layout(location = 1) in vec3 aU; // where in the sheet of letters, how visible
out vec3 vU;
${PLACE}
void main() { vU = aU; gl_Position = clip(onScreen(aP.xy, aP.z)); }`;
export const TEXT_F = `
in vec3 vU;
uniform sampler2D uLetters;
uniform float uLight, uGlow;
${GIVE}
void main() { float a = texture(uLetters, vU.xy, -.5).r * vU.z; oC = layer(uLight, uLight * uGlow, a); }`;

/** The name: struck from above, then filled in ten rungs from the lowest up. */
export const NAME_F = `
in vec2 vP;
uniform sampler2D uName, uNoise;
uniform vec4 uBox, uStep; // middle, width, height; outline, how many rungs are in, flash, gone
uniform vec2 uCap; // where the letters begin and end in the sheet, from its lower edge
${GIVE}
void main() {
  vec2 u = (vP - uBox.xy) / uBox.zw + .5;
  if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) discard;
  float m = texture(uName, u).r, soft = textureLod(uName, u, 2.6).r, edge = 4. * soft * (1. - soft);
  float y = (1. - u.y - uCap.x) / (uCap.y - uCap.x) * 10., rung = floor(clamp(y, 0., 9.)), k = clamp(uStep.y - rung, 0., 1.);
  float in_ = m * smoothstep(0., .06, k * 1.06 - (clamp(y, 0., 10.) - rung));
  float hot = in_ * (1. - smoothstep(0., 2.2, uStep.y - rung)) * step(uStep.y, 11.5);
  float crackle = texture(uNoise, vec2(u.x * 1.7, uStep.x * .37)).r;
  float line = edge * edge * smoothstep(.25, .6, uStep.x * 1.5 - abs(u.x - .5) * 1.4 - crackle * .3);
  float light = in_ * (.92 + hot * 1.6) + line * (uStep.z * 3. + .1 * (1. - k));
  oC = vec4(keep(light), keep(hot * .9 * in_ + line * uStep.z * 2.), 0., in_) * (1. - uStep.w);
}`;

/** Chalk in the air: soft clouds thrown up by the blow, lit by whatever burns next to them. */
export const DUST_V = `
layout(location = 0) in vec2 aC;
layout(location = 1) in vec4 aO; // x, y, depth, seed
layout(location = 2) in vec4 aV; // across, up, size, growth
layout(location = 3) in vec4 aT; // birth, life, thickness, turn
uniform float uWorld;
out vec2 vC, vP;
flat out vec4 vK;
flat out vec2 vL;
uniform vec2 uSource;
${PLACE}
void main() {
  float age = uWorld - aT.x, k = age / aT.y, angle = aT.w * age + aO.w * 6.28;
  if (k <= 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float slow = (1. - exp(-age * 3.4)) / 3.4, size = aV.z + aV.w * (1. - exp(-age * 2.6));
  vec2 p = aO.xy + aV.xy * slow + vec2(0., -26. * age);
  vC = aC; vK = vec4(aO.w, k, aT.z * smoothstep(0., .05, k) * pow(1. - k, 1.5), age);
  vec2 corner = turned(aC * size, angle);
  vP = p + corner; vL = turned(normalize(uSource - p + .01), -angle);
  gl_Position = clip(onScreen(vP, aO.z));
}`;
export const DUST_F = `
in vec2 vC, vP;
flat in vec4 vK;
flat in vec2 vL;
uniform sampler2D uNoise;
uniform float uAmbient;
${LAMPS}${GIVE}
void main() {
  float r = dot(vC, vC);
  if (r >= 1.) discard;
  vec2 q = vC * .15 + vec2(vK.x * 7.7, vK.x * 3.1) + vK.w * .01;
  float large = texture(uNoise, q).r, n = large * .6 + texture(uNoise, q * 2.9 + .4 + large * .2).r * .4;
  float a = smoothstep(.42 + vK.y * .16, .74, n + (1. - r) * .3) * smoothstep(1., .55, r) * vK.z;
  if (a <= .003) discard;
  float fold = large - texture(uNoise, q + vL * .022).r;
  float light = uAmbient * .5;
  for (int i = 0; i < 4; i++) if (uLamp[i].w > 0.) light += near(i, vec3(uLamp[i].xy - vP, uLamp[i].z * .7)) * .5;
  oC = layer(light * clamp(.62 + fold * 3.2 + (n - .5) * .9, .1, 1.9), 0., a);
}`;

/** Crumbs of chalk and sparks: stretched along their way. */
export const GRAIN_V = `
layout(location = 0) in vec2 aC;
layout(location = 1) in vec4 aO; // x, y, depth, size
layout(location = 2) in vec4 aV; // across, up, birth, life
uniform float uWorld, uFall;
out vec2 vC;
flat out float vK;
${PLACE}
void main() {
  float age = uWorld - aV.z, k = age / aV.w;
  if (k <= 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float slow = (1. - exp(-age * 1.6)) / 1.6;
  vec2 p = aO.xy + aV.xy * slow + vec2(0., .5 * uFall * age * age), v = aV.xy * exp(-age * 1.6) + vec2(0., uFall * age);
  float l = length(v); vec2 x = l > 1. ? v / l : vec2(1., 0.), y = vec2(-x.y, x.x);
  vC = aC; vK = pow(1. - k, .7);
  gl_Position = clip(onScreen(p + (x * aC.x * (1. + min(l * .004, 5.)) + y * aC.y) * aO.w, aO.z));
}`;
export const GRAIN_F = `
in vec2 vC;
flat in float vK;
uniform float uLight, uGlow;
${GIVE}
void main() { float a = (1. - smoothstep(.2, 1., length(vC))) * vK; oC = shine(a * uLight, a * uLight * uGlow); }`;

/** A point of light with its rays. */
export const GLINT_F = `
in vec2 vP;
uniform vec4 uSpot; // x, y, size, power
${GIVE}
void main() {
  vec2 d = (vP - uSpot.xy) / uSpot.z; float r = length(d);
  float e = uSpot.w * (exp(-r * r * 90.) * 1.6 + exp(-r * 7.) * .35 + exp(-abs(d.y) * 60. - abs(d.x) * 3.4) * .8 + exp(-abs(d.x) * 90. - abs(d.y) * 7.) * .4) * max(0., 1. - r);
  oC = shine(e, e * .7);
}`;

export const HALVE_F = `
in vec2 vU;
uniform sampler2D uFrom;
uniform vec2 uStep;
uniform float uFirst;
out vec4 oC;
float one(vec2 u) { vec2 c = texture(uFrom, u).rg; return uFirst > 0. ? min(back(c.g) + max(0., back(c.r) - .92) * .5, 8.) : back(c.r); }
void main() {
  float v = one(vU) * .25 + (one(vU + uStep * vec2(-1., -1.)) + one(vU + uStep * vec2(1., -1.)) + one(vU + uStep * vec2(-1., 1.)) + one(vU + uStep)) * .1875;
  oC = vec4(keep(v), 0., 0., 1.);
}`;
export const DOUBLE_F = `
in vec2 vU;
uniform sampler2D uFrom, uOwn;
uniform vec2 uStep;
uniform float uWide;
out vec4 oC;
float one(vec2 u) { return back(texture(uFrom, u).r); }
void main() {
  float v = (one(vU + uStep * vec2(-1., -1.)) + one(vU + uStep * vec2(1., -1.)) + one(vU + uStep * vec2(-1., 1.)) + one(vU + uStep)) / 6. + (one(vU + uStep * vec2(-2., 0.)) + one(vU + uStep * vec2(2., 0.)) + one(vU + uStep * vec2(0., -2.)) + one(vU + uStep * vec2(0., 2.))) / 12.;
  oC = vec4(keep(back(texture(uOwn, vU).r) * (1. - uWide) + v * uWide), 0., 0., 1.);
}`;

/** The last step: the glow, the white of the strike, the air it pushes away, the greys of the screen, a little grain;
 *  and at the end ten slats that open onto the app, the lowest first. */
export const SCREEN_F = `
in vec2 vU;
uniform sampler2D uScene, uGlow;
uniform vec4 uWave; // middle, radius, strength
uniform vec4 uTone; // glow, white, dark corners, grain
uniform vec2 uSize;
uniform float uTime, uSeen;
uniform float uSlat[10]; // how open each of the ten is
out vec4 oC;
float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  float down = (1. - vU.y) * 10.; int n = int(clamp(down, 0., 9.));
  if (fract(down) > 1. - uSlat[n]) { oC = vec4(0.); return; }
  vec2 u = vU, shape = vec2(uSize.x / uSize.y, 1.), way = (vU - uWave.xy) * shape; float r = length(way);
  if (uWave.w > 0.) { float q = (r - uWave.z) / .07; u -= way / max(r, .001) / shape * exp(-q * q) * uWave.w; }
  float light = back(texture(uScene, u).r) + back(texture(uGlow, u).r) * uTone.x;
  light *= 1. - uTone.z * smoothstep(.3, .82, length((vU - .5) * vec2(.95, 1.)));
  light = light * uSeen + uTone.y;
  // the picture's own greys stay as they are; only what is brighter than white bends
  light = light < .84 ? light : .84 + .16 * (1. - exp(-(light - .84) / .16));
  float c = pow(max(light, 0.), 1. / 2.2) + (chance(gl_FragCoord.xy + fract(uTime * 7.31) * 521.) - .5) * uTone.w;
  oC = vec4(vec3(1., .996, .984) * clamp(c, 0., 1.), 1.);
}`;

/** The ten lines of the end, in points of the screen: x, y, half the length, half the width. */
export const RUNG_V = `
layout(location = 0) in vec2 aC;
layout(location = 1) in vec4 aL;
layout(location = 2) in float aK;
uniform vec2 uScreen;
out vec2 vD;
flat out vec3 vK;
void main() {
  vec2 r = aL.zw + 1.; vD = aC * r; vK = vec3(aL.zw, aK);
  vec2 s = (aL.xy + vD) / uScreen * 2. - 1.; gl_Position = vec4(s.x, -s.y, 0., 1.);
}`;
export const RUNG_F = `
in vec2 vD;
flat in vec3 vK;
uniform float uDense;
out vec4 oC;
void main() {
  vec2 q = abs(vD) - vec2(max(vK.x - vK.y, 0.), 0.); float d = length(vec2(max(q.x, 0.), q.y)) - vK.y;
  float a = clamp(.5 - d * uDense, 0., 1.) * vK.z;
  oC = vec4(vec3(.957, .953, .937) * a, a);
}`;
