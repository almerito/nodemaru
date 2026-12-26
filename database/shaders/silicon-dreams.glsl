// @label Silicon Dreams
// @category scenes
// @author mrange
// @url https://www.shadertoy.com/user/mrange
// @description Violet landscape at dusk, with clouds and towers

uniform float speed;      // 0..3 = 1
uniform float zoom;       // 0.1..3 = 1
uniform float complexity; // 0.1..2 = 1

vec3 sd_hsv2rgb_func(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

vec3 sd_getBY() { return sd_hsv2rgb_func(vec3(0.05+0.7, 0.7, 0.8)); }
vec3 sd_getBG() { return sd_hsv2rgb_func(vec3(0.95+0.7, 0.6, 0.3)); }
vec3 sd_getBW() { return sd_hsv2rgb_func(vec3(0.55+0.7, 0.3, 2.0)); }
vec3 sd_getBF() { return sd_hsv2rgb_func(vec3(0.82+0.7, 0.6, 2.0)); }

vec3 sd_getFC() { return 0.04 * vec3(1.0, 2.0, 0.0); }
vec3 sd_getLD() { return normalize(vec3(1.0, -0.5, 3.0)); }
vec3 sd_getRN() { return normalize(vec3(-0.1, 1.0, 0.1)); }
vec4 sd_getGG() { return vec4(-700.0, 300.0, 1000.0, 400.0); }

float sd_hash(vec2 co) {
  return fract(sin(dot(co.xy, vec2(12.9898, 58.233))) * 13758.5453);
}

vec3 sd_tanh_approx(vec3 x) {
  vec3 x2 = x*x;
  return clamp(x*(27.0 + x2)/(27.0+9.0*x2), -1.0, 1.0);
}

float sd_ray_sphere(vec3 ro, vec3 rd, vec4 sph) {
  vec3 oc = ro - sph.xyz;
  float b = dot(oc, rd);
  float c = dot(oc, oc) - sph.w*sph.w;
  float h = b*b - c;
  if(h < 0.0) return -1.0;
  h = sqrt(h);
  return -b - h;
}

float sd_ray_plane(vec3 ro, vec3 rd, vec4 p) {
  return -(dot(ro, p.xyz) + p.w) / dot(rd, p.xyz);
}

float sd_doctahedron(vec3 p, float s) {
  p = abs(p);
  return (p.x + p.y + p.z - s) * 0.57735027;
}

vec3 sd_path(float z) {
  vec2 PA = vec2(6.0, 1.41);
  vec2 PB = vec2(0.056, 0.035);
  vec2 PO = vec2(25.0, 3.3);
  return vec3(PO + PA * cos(PB * z), z);
}

vec3 sd_dpath(float z) {
  vec2 PA = vec2(6.0, 1.41);
  vec2 PB = vec2(0.056, 0.035);
  return vec3(-PA * PB * sin(PB * z), 1.0);
}

vec3 sd_ddpath(float z) {
  vec2 PA = vec2(6.0, 1.41);
  vec2 PB = vec2(0.056, 0.035);
  return vec3(-PA * PB * PB * cos(PB * z), 0.0);
}

float sd_dfbm(vec3 p) {
  float d = p.y + 0.6;
  float a = 1.0;
  vec2 D = vec2(0.0);
  vec2 P = 0.23 * p.xz;
  vec4 o;
  mat2 MatR = mat2(1.2, 1.6, -1.6, 1.2);

  for(int j=0; j<7; ++j) {
    o = cos(vec4(P.x, P.x, P.y, P.y) + vec4(11, 0, 11, 0));
    vec3 pp = vec3(o.y, o.x, 0.0) * vec3(o.z, o.w, o.z);
    D += pp.xy;
    d -= a * (1.0 + pp.z) / (1.0 + 3.0 * dot(D, D));
    P *= MatR;
    a *= 0.55;
  }
  return d;
}

float sd_dpyramid(vec3 p, out vec3 oo) {
  const float ZZ_CONST = 11.0;
  const float PR = 0.66;
  vec2 n = floor(p.xz / ZZ_CONST + 0.5);
  p.xz -= n * ZZ_CONST;

  float h0 = sd_hash(n);
  float h1 = fract(9677.0 * h0);
  float h = 0.3 * ZZ_CONST * h0 * h0 + 0.1;
  float d = sd_doctahedron(p, h);

  oo = vec3(1e3, 0.0, 0.0);
  if(h1 < PR) return 1e3;
  oo = vec3(d, h0, h);
  return d;
}

float sd_df(vec3 p, out vec3 oo) {
  p.y = abs(p.y);
  float d0 = sd_dfbm(p);
  float d1 = sd_dpyramid(p, oo);
  return min(d0, d1);
}

float sd_fbm_noise(float x) {
  float a = 1.0;
  float h = 0.0;
  for(int i=0; i<5; ++i) {
    h += a * sin(x);
    x *= 2.03;
    x += 123.4;
    a *= 0.55;
  }
  return abs(h);
}

vec3 sd_hsv2rgb(vec3 c) {
   return sd_hsv2rgb_func(c);
}

vec4 sd_render(vec2 p2, vec2 q2, float iTime, vec2 iResolution, float complexity) {
    float d = 1.0;
    float z = 0.0;
    const float OFF = 0.7;
    float T = iTime * 3.0; // Moved T here to use locally, check order?
    // Wait, T was initialized early.
    // T = iTime * 3.0;
    // Moved constants inside render to be safe
    const float TAU = 6.283185307;

    vec3 oo;
    vec3 O = vec3(0.0);
    vec3 p;
    vec3 P = sd_path(T);
    vec3 ZZ = normalize(sd_dpath(T) + vec3(0.0, -0.1, 0.0));
    vec3 XX = normalize(cross(ZZ, vec3(0.0, 1.0, 0.0) + sd_ddpath(T)));
    vec3 YY = cross(XX, ZZ);
    vec3 R_dir = normalize(-p2.x * XX + p2.y * YY + 2.0 * ZZ);

    vec3 cBY = sd_getBY();
    vec3 cBW = sd_getBW();
    vec3 cBG = sd_getBG();
    vec3 cBF = sd_getBF();
    vec3 LD = sd_getLD();
    vec3 RN = sd_getRN();

    vec3 Y_col = (1.0 + R_dir.x) * cBY;
    vec3 S = (1.0 + R_dir.y) * cBW * Y_col;

    vec4 M;
    for(int i=0; i<50; ++i) {
        if(d <= 1e-5 || z >= 2e2) break;
        p = z * R_dir + P;
        d = sd_df(p, oo);
        if(p.y > 0.0) {
            O += cBG + min(d, 9.0) * Y_col;
        } else {
            O += S;
            oo.x *= 9.0;
        }

        O += mix(0.02, 1.0, 0.5 + 0.5 * sin(iTime + TAU * oo.y))
           * smoothstep(oo.z * 0.78, oo.z * 0.8, abs(p.y))
           / max(oo.x + oo.x * oo.x * oo.x * oo.x * 9.0, 1e-2)
           * cBF;

        z += d * 0.7;
    }

    O *= 9E-3;

    if(R_dir.y > 0.0) {
        M = sd_getGG();
        vec3 S_bg = M.xyz + P;
        M.xyz = S_bg;
        z = sd_ray_sphere(P, R_dir, M);
        d = z;

        Y_col = vec3(0.0);
        if(z > 0.0) {
            p = P + R_dir * z;
            ZZ = normalize(p - M.xyz);
            Y_col += max(dot(LD, ZZ), 0.0)
                   * smoothstep(1.0, 0.89, 1.0 + dot(R_dir, ZZ))
                   * sd_fbm_noise(2e-2 * dot(p, RN));
        }
        M = vec4(RN, -dot(RN, S_bg));
        z = sd_ray_plane(P, R_dir, M);
        if(z > 0.0 && (d < 0.0 || z < d)) {
             p = P + R_dir * z;
             d = distance(S_bg, p);
             Y_col += abs(dot(LD, RN))
                    * step(M.w * 1.41, d)
                    * step(d, M.w * 2.0)
                    * sd_fbm_noise(0.035 * d);
        }
        Y_col *= smoothstep(0.0, 0.2, R_dir.y);
        Y_col += clamp((sd_hsv2rgb(vec3(OFF - 0.4 * R_dir.y, 0.5 + 1.0 * R_dir.y, 3.0 / (1.0 + 800.0 * R_dir.y * R_dir.y * R_dir.y)))), 0.0, 1.0);

        O *= Y_col;
    }

    O -= (length(q2) + 0.2) * sd_getFC();
    O = sd_tanh_approx(O);
    O = max(O, 0.0);
    O = sqrt(O);

    return vec4(O, 1.0);
}

vec4 render(vec2 st) {
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
    float iTime = time * speed;
    vec2 iResolution = resolution;

    vec2 r = iResolution.xy;
    vec2 p2 = (frag.xy*2.-r)/r.y;
    p2 = -p2;
    p2 /= zoom;
    vec2 q2 = frag.xy/r;

    return sd_render(p2, q2, iTime, iResolution, complexity);
}
