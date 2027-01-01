/**
 * The world Final Destiny looks at, one ray per pixel. Channel 0 is the arena floor photographed from
 * above, channel 1 is everything in the air above it, channel 2 an atlas of the bodies turned to the
 * camera (4 × 2 cells of 480, in a 1920 × 1280 sheet). `MythView` takes the pictures and feeds the uniforms; units are world px.
 */
export const EYE = 40;
export const FOCAL = 480;
export const BODY_MAX = 18;
/** Of those, how many can be fighters with a cell of their own. The rest are cut out of the air picture. */
export const CELL_MAX = 8;
/** World px across one atlas cell, for a body of normal size. */
export const CELL_SPAN = 128;
/** How high a body's middle floats. */
export const BODY_H = 27;

export const MYTH_VIEW_FRAG = `
precision highp float;
uniform vec2 resolution;
uniform sampler2D iChannel0;
uniform sampler2D iChannel1;
uniform sampler2D iChannel2;
uniform vec4 uCam;
uniform vec4 uBounds;
uniform vec4 uMap;
uniform vec4 uMood;
uniform vec4 uBody[${BODY_MAX}];
uniform vec4 uSpot[${BODY_MAX}];
uniform float uT;
uniform vec3 uVoid;
uniform vec3 uDusk;
uniform vec3 uIris;
uniform vec3 uGold;
uniform vec3 uStar;
uniform vec3 uRed;
varying vec2 fragCoord;

const float EYE = ${EYE}.0;
const float WALL = 92.0;
// Art this close to a body's middle is part of the body.
const float NEAR_BODY = 44.0;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.3 + noise(p * 4.3 + 3.0) * 0.15; }
float box(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return max(d.x, d.y); }
float tri(vec2 p, vec2 top, float slope, float base) { return max(abs(p.x - top.x) * slope - (top.y - p.y), base - p.y); }

vec4 mapTex(sampler2D s, vec2 p) {
  vec2 uv = (p - uMap.xy) / uMap.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0);
  return texture2D(s, uv);
}

// Firelight from the torches along the walls.
float torchLight(vec2 p) {
  float dx = min(p.x - uBounds.x, uBounds.z - p.x), dy = min(p.y - uBounds.y, uBounds.w - p.y);
  float ax = 0.5 + 0.5 * cos((p.y - uBounds.y) * 0.03927), ay = 0.5 + 0.5 * cos((p.x - uBounds.x) * 0.03927);
  return ax * exp(-dx / 60.0) + ay * exp(-dy / 60.0);
}

vec3 floorAt(vec2 p, float z) {
  vec2 q = p / 40.0; q.x += 0.5 * mod(floor(q.y), 2.0);
  vec2 id = floor(q), f = fract(q);
  float lod = clamp(1.0 - z / 700.0, 0.0, 1.0);
  float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  float joint = smoothstep(0.02, 0.06, edge);
  float bevel = smoothstep(0.06, 0.13, min(f.x, f.y)) - 0.5 * smoothstep(0.87, 0.95, max(f.x, f.y));
  float grain = fbm(p * 0.19) * 0.6 + noise(p * 0.9) * 0.4 * lod;
  vec3 col = mix(uDusk * 1.25, mix(uDusk, uIris, 0.42), hash(id) * 0.55 + grain * 0.45);
  col *= mix(1.0, (0.62 + 0.38 * joint) * (0.86 + 0.16 * bevel), 0.35 + 0.65 * lod);
  // A gold sun wheel set in the middle of the arena.
  vec2 c = p - (uBounds.xy + uBounds.zw) * 0.5; float r = length(c), a = atan(c.y, c.x);
  float ring = smoothstep(2.6, 1.2, abs(r - 118.0)) + smoothstep(2.0, 0.8, abs(r - 96.0)) + smoothstep(1.8, 0.8, abs(r - 34.0));
  float rays = smoothstep(0.08, 0.03, abs(fract(a * 2.5465) - 0.5) - 0.12 * (1.0 - r / 96.0)) * step(38.0, r) * step(r, 92.0);
  col = mix(col, uGold * 0.72, clamp(ring + rays * 0.5, 0.0, 1.0) * 0.55);
  vec4 art = mapTex(iChannel0, p);
  col = col * (1.0 - art.a) + art.rgb * (0.78 + 0.3 * grain);
  // Contact shadows.
  for (int i = 0; i < ${BODY_MAX}; i++) {
    if (uBody[i].x <= 0.0) break;
    float d = length(p - uSpot[i].xy) / (23.0 * uBody[i].w);
    col *= 1.0 - 0.62 * uSpot[i].z * smoothstep(1.25, 0.25, d);
  }
  return col + uGold * torchLight(p) * 0.2;
}

vec3 wallAt(float u, float h) {
  float k = fract(u / 80.0), id = floor(u / 80.0);
  vec2 b = vec2(u / 22.0 + 0.5 * mod(floor(h / 11.0), 2.0), h / 11.0);
  vec2 bf = fract(b);
  float mortar = smoothstep(0.02, 0.09, min(min(bf.x, 1.0 - bf.x) * 2.0, min(bf.y, 1.0 - bf.y)));
  vec3 col = mix(uDusk, uIris, 0.2 + 0.18 * hash(floor(b))) * (0.62 + 0.38 * mortar) * (0.8 + 0.3 * fbm(vec2(u, h) * 0.13));
  // Arches, with doors of dark behind them.
  vec2 q = vec2((k - 0.5) * 80.0, h);
  float arch = max(abs(q.x) - 19.0, h - 40.0); arch = min(arch, max(length(q - vec2(0.0, 40.0)) - 19.0, -h));
  float even = mod(id, 2.0);
  if (even > 0.5) {
    col = mix(uGold * 0.6, col, smoothstep(0.0, 1.5, abs(arch - 2.0) - 1.2));
    if (arch < 0.0) { col = uVoid * (0.7 + 0.5 * h / 60.0); if (mod(q.x + 19.0, 7.6) < 1.5 || abs(h - 26.0) < 0.9) col = uIris * 0.42; }
  } else {
    // A shield on the wall: the eye, the hammer, the sword and the snake take turns.
    vec2 e = q - vec2(0.0, 40.0); float r = length(e);
    if (r < 17.0) {
      float kind = mod(floor(id * 0.5), 4.0);
      col = mix(uIris * 0.5, uDusk, r / 17.0);
      float m;
      if (kind < 0.5) m = min(abs(length(vec2(e.x, abs(e.y) + 8.0)) - 13.5) - 0.9, r - 3.6);
      else if (kind < 1.5) m = min(box(e, vec2(0.0, 5.0), vec2(9.0, 4.5)), box(e, vec2(0.0, -4.0), vec2(1.7, 8.0)));
      else if (kind < 2.5) m = min(box(e, vec2(0.0, 1.0), vec2(1.7, 12.0)), box(e, vec2(0.0, -6.0), vec2(6.5, 1.3)));
      else m = abs(e.x - 5.0 * sin(e.y * 0.45)) - 1.9;
      col = mix(uGold, col, smoothstep(0.0, 1.0, m));
      col = mix(uGold * 0.85, col, smoothstep(0.8, 1.6, abs(r - 15.8)));
    }
  }
  // Columns and their torches.
  float cx = (k > 0.5 ? k - 1.0 : k) * 80.0;
  if (abs(cx) < 9.0) {
    float s = sqrt(1.0 - (cx / 9.0) * (cx / 9.0));
    col = mix(uDusk, uStar, 0.2) * (0.35 + 0.7 * s) * (0.86 + 0.14 * cos(cx * 2.6));
    if (h < 7.0 || h > 72.0) col = uGold * (0.35 + 0.5 * s);
    vec2 fl = vec2(cx, h - 56.0); fl.x += (noise(vec2(uT * 6.0 + id * 9.0, h * 0.16)) - 0.5) * 6.0 * clamp(fl.y / 14.0, 0.0, 1.0);
    float flame = length(vec2(fl.x, fl.y * (fl.y > 0.0 ? 0.42 : 1.1))) - 4.6;
    if (box(vec2(cx, h), vec2(0.0, 49.0), vec2(3.4, 2.6)) < 0.0) col = uGold * 0.8;
    col = mix(mix(uStar, uGold, smoothstep(-4.0, -0.5, flame)), col, smoothstep(-0.8, 0.6, flame));
  }
  float glow = exp(-length(vec2(cx, h - 58.0)) / 21.0) * (0.85 + 0.15 * sin(uT * 13.0 + id * 3.0));
  col += uGold * glow * 0.62;
  // A Greek key along the top, then the lip.
  if (h > 76.0) {
    vec2 g = vec2(fract(u / 13.0) * 13.0, h - 76.0);
    col = uDusk * 0.9;
    float key = min(box(g, vec2(6.5, 9.6), vec2(6.5, 0.8)), min(box(g, vec2(1.0, 6.0), vec2(0.8, 4.0)), min(box(g, vec2(5.4, 2.4), vec2(5.0, 0.8)), min(box(g, vec2(9.6, 4.4), vec2(0.8, 2.6)), box(g, vec2(7.4, 6.4), vec2(2.8, 0.8))))));
    col = mix(uGold, col, smoothstep(0.0, 0.8, key));
    if (h > 88.0) col = uGold * (0.55 + 0.45 * smoothstep(88.0, 92.0, h));
  }
  return col * (0.72 + 0.28 * smoothstep(0.0, 22.0, h));
}

vec3 skyAt(float az, float el) {
  float e = clamp(el, 0.0, 1.3);
  vec3 col = mix(mix(uIris, uDusk, 0.35) * 0.85, uVoid, smoothstep(0.05, 0.85, e));
  float band = fbm(vec2(az * 3.0 + 4.0, el * 5.0 - az * 1.4));
  col += uIris * smoothstep(0.5, 0.85, band) * 0.38;
  // Aurora for the north.
  float w = 0.5 + 0.1 * sin(az * 3.0 + uT * 0.2) + 0.06 * sin(az * 7.0 - uT * 0.33);
  float cur = exp(-abs(el - w) * 9.0) * (0.55 + 0.45 * noise(vec2(az * 26.0, uT * 0.5)));
  col += mix(vec3(0.15, 0.85, 0.6), uIris, clamp((el - w) * 5.0 + 0.5, 0.0, 1.0)) * cur * 0.3;
  for (int k = 0; k < 2; k++) {
    float n = k == 0 ? 60.0 : 24.0;
    vec2 g = vec2(az * n / 3.14159, el * n * 0.5), id = floor(g); float hs = hash(id + float(k) * 31.0);
    if (hs > 0.72) {
      vec2 o = fract(g) - vec2(0.25 + 0.5 * hash(id + 3.0), 0.25 + 0.5 * hash(id + 8.0));
      float tw = 0.6 + 0.4 * sin(uT * (1.5 + hs * 3.0) + hs * 60.0);
      col += uStar * tw * smoothstep(k == 0 ? 0.09 : 0.06, 0.0, length(o)) * (0.4 + hs * 0.6);
    }
  }
  // Moon, with a solar eye in it.
  vec2 m = vec2(mod(az - 0.7 + 3.14159, 6.28318) - 3.14159, el - 0.72); float mr = length(m);
  col += uGold * exp(-mr * 9.0) * 0.5;
  if (mr < 0.085) col = mix(uStar, uGold, 0.3 + 0.3 * fbm(m * 40.0));
  // Skyline: pyramids, a temple, a castle and the world tree, twice round.
  float qz = mod(az, 6.28318); vec2 p = vec2((mod(qz, 0.7854) - 0.3927) * 1.9, 0.27 + (el - 0.25) * 1.75); float q = mod(floor(qz / 0.7854), 4.0); float d = 1.0;
  float ground = el - 0.25 - 0.025 * noise(vec2(az * 9.0, 2.0));
  if (q < 0.5) { d = min(tri(p, vec2(-0.12, 0.66), 1.25, 0.0), min(tri(p, vec2(0.3, 0.53), 1.25, 0.0), tri(p, vec2(-0.47, 0.44), 1.25, 0.0))); }
  else if (q < 1.5) {
    d = min(tri(p, vec2(0.0, 0.63), 0.36, 0.52), box(p, vec2(0.0, 0.505), vec2(0.33, 0.015)));
    d = min(d, max(abs(mod(p.x + 0.0425, 0.085) - 0.0425) - 0.016, max(abs(p.x) - 0.31, p.y - 0.5))); d = min(d, box(p, vec2(0.0, 0.26), vec2(0.36, 0.09)));
  } else if (q < 2.5) {
    float cr = 0.018 * step(0.5, fract(p.x * 22.0));
    d = min(box(p, vec2(0.0, 0.2), vec2(0.42, 0.21 + cr)), min(box(p, vec2(-0.3, 0.3), vec2(0.055, 0.26 + cr)), box(p, vec2(0.33, 0.3), vec2(0.055, 0.22 + cr))));
    d = min(d, min(box(p, vec2(0.04, 0.35), vec2(0.075, 0.3)), min(tri(p, vec2(0.04, 0.82), 1.7, 0.64), tri(p, vec2(-0.3, 0.7), 2.0, 0.56))));
  } else {
    float tw = 0.045 + 0.05 * pow(abs(p.y - 0.42) * 3.0, 2.0);
    d = min(abs(p.x + 0.02 * sin(p.y * 14.0)) - tw, 0.5);
    float leaf = length(vec2(p.x * 0.62, p.y - 0.74)) - 0.19 + 0.07 * fbm(p * 13.0); d = min(d, leaf);
  }
  d = min(d, ground);
  vec3 sil = mix(uDusk, uVoid, 0.45) + uIris * 0.1 * smoothstep(0.6, 0.27, el);
  col = mix(sil + uGold * 0.4 * smoothstep(-0.007, 0.0, d), col, smoothstep(0.0, 0.006, d));
  return col;
}

// Somebody in the stands: x in px from the middle of the seat, y above the bench.
vec4 fan(vec2 p, float seed) {
  float cheer = max(uMood.x, uMood.z), boo = uMood.y;
  float hop = cheer * (4.0 + 6.0 * uMood.z) * abs(sin(uT * (7.0 + 3.0 * seed) + seed * 40.0)) + 0.6 * sin(uT * 2.0 + seed * 30.0);
  p.x -= boo * 2.4 * sin(uT * 9.0 + seed * 20.0); p.y -= hop;
  float head = length(p - vec2(0.0, 16.0)) - 5.4, bod = length((p - vec2(0.0, 5.0)) * vec2(1.0, 0.78)) - 8.6;
  float up = clamp(cheer + boo * step(0.55, seed), 0.0, 1.0);
  vec2 hand = vec2(10.0 + 2.0 * sin(uT * 11.0 + seed * 9.0) * up, mix(4.0, 24.0, up));
  float arms = min(length(vec2(abs(p.x), p.y) - hand) - 2.7, up > 0.4 ? max(abs(abs(p.x) - 9.5) - 1.4, abs(p.y - 15.0) - 8.0) : 9.0);
  float d = min(min(head, bod), arms);
  if (d > 0.7) return vec4(0.0);
  vec3 robe = seed < 0.3 ? mix(uIris, uStar, 0.12) : seed < 0.55 ? uGold * 0.72 : seed < 0.78 ? mix(uDusk, uIris, 0.6) : mix(uRed, uDusk, 0.5);
  vec3 col = head < bod && head < arms ? mix(uStar, robe, 0.45) : robe;
  col *= 0.52 + 0.48 * clamp((p.y + 4.0) / 22.0, 0.0, 1.0);
  // Faces, and what each people wear on their heads.
  if (head < 0.0 && length(vec2(abs(p.x) - 2.1, p.y - 16.4)) < 1.1) col = uVoid;
  if (head < 0.7 && p.y > 18.4) col = seed < 0.3 ? uGold : seed < 0.55 ? uRed * 0.8 : seed < 0.78 ? vec3(0.62, 0.68, 0.76) : uGold * 0.6;
  return vec4(col, smoothstep(0.7, -0.3, d));
}

// The air art at a spot, unless a body wears it. hz is how high in the slab, 0 to 1.
vec4 airAt(vec2 p, float hz) {
  vec4 s = mapTex(iChannel1, p);
  if (s.a < 0.05) return vec4(0.0);
  for (int i = 0; i < ${BODY_MAX}; i++) {
    if (uBody[i].x <= 0.0) break;
    if (length(p - uSpot[i].xy) < (NEAR_BODY - 3.0) * uBody[i].w) return vec4(0.0);
  }
  // Only the solid middle of a thing reaches the top and bottom of the slab, which rounds it off.
  float mid = hz * 2.0 - 1.0;
  return s * smoothstep(0.05 + 0.75 * mid * mid, 0.22 + 0.78 * mid * mid, s.a);
}

void hitBox(vec2 o, vec2 d, float grow, out float z, out float u) {
  float tx = d.x > 0.0 ? (uBounds.z + grow - o.x) / d.x : (uBounds.x - grow - o.x) / min(d.x, -1e-5);
  float ty = d.y > 0.0 ? (uBounds.w + grow - o.y) / d.y : (uBounds.y - grow - o.y) / min(d.y, -1e-5);
  if (tx < ty) { z = tx; u = o.y + d.y * tx - uBounds.y; } else { z = ty; u = o.x + d.x * ty - uBounds.x + 4000.0; }
}

void main() {
  vec2 px = fragCoord * (960.0 / resolution.x);
  float right = (px.x - 480.0) / ${FOCAL}.0, down = (px.y - uCam.w) / ${FOCAL}.0;
  vec2 fw = vec2(cos(uCam.z), sin(uCam.z)), rt = vec2(-fw.y, fw.x), dir = fw + rt * right;
  float zw, u; hitBox(uCam.xy, dir, 0.0, zw, u);
  float h = EYE - down * zw, zHit = zw; vec3 col;
  vec3 haze = mix(uDusk, uIris, 0.3) * 0.62;
  if (h < 0.0) { zHit = EYE / down; col = floorAt(uCam.xy + dir * zHit, zHit); }
  else if (h < WALL) col = wallAt(u, h);
  else {
    bool done = false;
    for (int i = 0; i < 5; i++) {
      float fi = float(i), z, uu; hitBox(uCam.xy, dir, 10.0 + fi * 30.0, z, uu);
      float hh = EYE - down * z - (WALL + fi * 19.0);
      if (hh < 0.0) { col = mix(uDusk, uIris, 0.24) * (0.62 + 0.38 * smoothstep(-19.0, 0.0, hh)); if (hh > -2.2) col = uGold * 0.42; zHit = z; done = true; break; }
      if (hh < 46.0) {
        float seat = uu / 25.0 + fi * 0.5, id = floor(seat), sd = hash(vec2(id, fi + 2.0));
        if (sd > 0.09) {
          vec4 s = fan(vec2((fract(seat) - 0.5) * 25.0, hh), fract(sd * 7.31));
          if (s.a > 0.4) { col = s.rgb * (0.95 - fi * 0.07); zHit = z; done = true; break; }
        }
      }
    }
    if (!done) {
      float z, uu; hitBox(uCam.xy, dir, 172.0, z, uu); float hh = EYE - down * z - (WALL + 82.0);
      float a = abs(fract(uu / 58.0) - 0.5) * 58.0;
      bool solid = hh < 54.0 && (hh > 44.0 || a > 21.0 || hh > 24.0 + sqrt(max(0.0, 441.0 - a * a)));
      if (solid) { col = mix(uDusk, uIris, 0.22) * (hh > 44.0 ? 1.15 : 0.55 + 0.022 * (29.0 - a) * 1.5); if (abs(hh - 45.0) < 1.4 || hh > 52.0) col = uGold * 0.55; zHit = z; }
      else { col = skyAt(uCam.z + atan(right), -down / sqrt(1.0 + right * right)); zHit = 1e5; }
    }
  }
  if (zHit < 9e4) col = mix(col, haze, clamp((zHit - 160.0) / 1500.0, 0.0, 0.62));

  // The bodies, nearest first, and the slab of air art in between.
  float zb = 1e5; vec4 body = vec4(0.0);
  for (int i = 0; i < ${BODY_MAX}; i++) {
    vec4 b = uBody[i]; if (b.x <= 0.0 || b.x > zHit + 26.0) break;
    float size = b.w; vec2 q = vec2(right * b.x - b.y, EYE - down * b.x - uSpot[i].w) / size;
    if (abs(q.x) > ${CELL_SPAN / 2 - 1}.0 || abs(q.y) > ${CELL_SPAN / 2 - 1}.0 || q.y * size < -uSpot[i].w - 5.0) continue;
    vec2 cell = vec2(mod(b.z, 4.0), floor(b.z / 4.0));
    vec2 uv = (cell + vec2(0.5) + vec2(q.x, -q.y) / ${CELL_SPAN}.0) / vec2(4.0, 2.6667);
    vec4 t = b.z < 0.0 ? vec4(0.0) : texture2D(iChannel2, uv);
    // What a kit draws right on a body (a shield, a mask, a whole bee) belongs to its picture, not to the air.
    vec4 w = mapTex(iChannel1, uSpot[i].xy + vec2(q.x, -q.y) * size) * smoothstep(NEAR_BODY, NEAR_BODY - 7.0, length(q));
    if (t.a < 0.01 && w.a < 0.01) continue;
    float r = length(q) / 22.0; vec3 lit = t.rgb;
    float n = sqrt(max(0.0, 1.0 - r * r)); vec3 nm = vec3(q.x / 22.0, q.y / 22.0, n);
    float sph = b.z < 0.0 ? 0.0 : smoothstep(1.02, 0.92, r);
    float dif = clamp(dot(nm, normalize(vec3(-0.5, 0.75, 0.55))), 0.0, 1.0);
    vec3 shaded = lit * (0.5 + 0.72 * dif) + vec3(1.0, 0.95, 0.85) * pow(dif, 26.0) * 0.5 * t.a + uIris * pow(1.0 - n, 3.0) * 0.55 * t.a;
    lit = mix(lit * (0.8 + 0.25 * clamp(0.5 + q.y / 50.0, 0.0, 1.0)), shaded, sph);
    lit = mix(lit, haze * t.a, clamp((b.x - 200.0) / 1700.0, 0.0, 0.4));
    float a = uSpot[i].z;
    lit = lit * a * (1.0 - w.a) + w.rgb; t.a = t.a * a * (1.0 - w.a) + w.a; a = 1.0;
    body += vec4(lit, t.a) * a * (1.0 - body.a);
    if (t.a * a > 0.5 && zb > 9e4) zb = b.x;
    if (body.a > 0.97) break;
  }
  vec4 air = vec4(0.0); float zAir = 1e5;
  if (down > 0.004) {
    const float LO = 15.0, HI = 31.0;
    float z0 = max(24.0, (EYE - HI) / down), z1 = min(min((EYE - LO) / down, zHit), 1500.0);
    if (z1 > z0) {
      // Two plain loops, not one in the other: some drivers unroll them, and take seconds to compile the product.
      float step_ = (z1 - z0) / 32.0, b = -1.0;
      for (int i = 0; i < 32; i++) {
        float z = z0 + (float(i) + 0.5) * step_; vec4 s = airAt(uCam.xy + dir * z, (EYE - down * z - LO) / (HI - LO));
        if (s.a > air.a + 0.04) { air = s; b = z; if (s.a > 0.3) break; }
      }
      if (b > 0.0) {
        // Walk back to where the ray went in, so an edge is an edge at any distance.
        float a = b - step_, seen = air.a * 0.6;
        for (int k = 0; k < 4; k++) { float m = (a + b) * 0.5; vec4 q = airAt(uCam.xy + dir * m, (EYE - down * m - LO) / (HI - LO)); if (q.a > seen) { b = m; if (q.a > air.a) air = q; } else a = m; }
        air.rgb *= 0.74 + 0.46 * (EYE - down * b - LO) / (HI - LO); zAir = b;
      }
      air *= smoothstep(24.0, 60.0, zAir);
    }
  }
  if (zAir < zb) { col = mix(col, vec3(0.0), body.a) + body.rgb; col = col * (1.0 - air.a) + air.rgb; }
  else { col = col * (1.0 - air.a) + air.rgb; col = col * (1.0 - body.a) + body.rgb; }

  vec2 v = (px - vec2(480.0, 320.0)) / vec2(480.0, 320.0);
  col *= 1.0 - 0.3 * smoothstep(0.55, 1.5, length(v));
  col = mix(col, uRed, uMood.w * 0.5 * smoothstep(0.55, 1.35, length(v)));
  gl_FragColor = vec4(col, 1.0);
}
`;
