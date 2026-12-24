// @label Bismuth Crystal
// @category scenes
// @author LeonelDMT
// @url https://www.shadertoy.com/view/fffyzj
// @description Iridescent hopper crystals which grow without end. Turn and Tilt can be driven, e.g. by the mouse. Adapted from "Cristal de Bismuto", CC BY-NC-SA 4.0.

// "Cristal de Bismuto" by LeonelDMT, 2026-11-17, https://www.shadertoy.com/view/fffyzj
// Licence: CC BY-NC-SA 4.0, https://creativecommons.org/licenses/by-nc-sa/4.0/ (this file too)
// Changes: ported to a Nodemaru node, controls added in place of the mouse, optional background,
// comments translated.

uniform float speed;     // 0..3 = 1
uniform int crystals;    // 3..18 = 18
uniform float zoom;      // 0.5..2 = 1
uniform float turn;      // -1..1 = 0
uniform float tilt;      // -1.5..1 = 0
uniform float film;      // -40..160 = 0
uniform float exposure;  // 0.2..3 = 1
uniform bool background; // = true

#define PI 3.14159265359
#define TAU 6.28318530718
#define MAX_STEPS 88
#define MAX_DIST 9.5

vec4 gCrys[18];
vec4 gSize[18];
vec4 gRot[18];
vec4 gMeta[18];
vec4 gFlip[18];
vec4 gOc[18];
vec4 gBoundSphere = vec4(0.0, 0.0, 0.0, 2.0);

float hash13(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
}

// Box between two corners
float sdBoxMinMax(vec3 p, vec3 bMin, vec3 bMax) {
    vec3 c = 0.5 * (bMin + bMax);
    vec3 h = 0.5 * (bMax - bMin);
    vec3 q = abs(p - c) - h;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

// Stepped hopper crystal with raised rims and open spirals on its faces. s = abs(p) - b
float sdHopperBoxCore(vec3 p, vec3 s, vec3 b, float bevel, float stepScale, float maxStep, float invDenom, vec3 flip, out float terraceId) {
    float dBox = length(max(s, 0.0)) + min(max(s.x, max(s.y, s.z)), 0.0);

    float m1 = max(s.x, max(s.y, s.z));
    float m3 = min(s.x, min(s.y, s.z));
    float m2 = (s.x + s.y + s.z) - m1 - m3;

    float height = m1;
    float inward = -m2;

    float stepW = 0.062 * stepScale;
    float stepD = 0.044 * stepScale;
    float lipW = stepW * 0.25;
    float lipH = stepD * 0.30;
    float cornerR = 0.002 * stepScale;

    float kProj = (inward * stepW - height * stepD) * invDenom;
    float kBase = clamp(floor(kProj), 0.0, maxStep - 1.0);

    float dMin = height + maxStep * stepD;
    terraceId = maxStep;

    for (int j = 0; j < 3; j++) {
        float fi = clamp(kBase + float(j - 1), 0.0, maxStep - 1.0);
        vec2 q = vec2(inward - (fi + 1.0) * stepW, height + fi * stepD) + cornerR;
        float dStep = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - cornerR;

        if (fi > 0.5) {
            vec2 qLip = vec2(
                abs(inward - (fi * stepW + lipW)) - lipW,
                height + fi * stepD - lipH
            ) + cornerR;
            float dLip = length(max(qLip, 0.0)) + min(max(qLip.x, qLip.y), 0.0) - cornerR;
            dStep = min(dStep, dLip);
        }

        if (dStep < dMin) {
            dMin = dStep;
            terraceId = fi;
        }
    }

    float d = max(dMin, dBox) - bevel;

    float pad = 0.02 * stepScale;
    if (maxStep >= 2.5 && d < pad * 1.5) {

        vec3 pf = p * flip;
        float cutD = 1.55 * stepD;
        float bx = b.x;
        float by = b.y;
        float bz = b.z;
        float dGap = 1e5;

        dGap = min(dGap, sdBoxMinMax(pf, vec3(-0.12 * bx, by - cutD, bz - 1.25 * stepW), vec3(bx - 1.25 * stepW, by + pad, bz + pad)));
        dGap = min(dGap, sdBoxMinMax(pf, vec3(bx - 2.15 * stepW, by - cutD, -0.25 * bz), vec3(bx - 0.95 * stepW, by + pad, bz - 0.95 * stepW)));
        dGap = min(dGap, sdBoxMinMax(pf, vec3(-bx - pad, by - cutD, -0.35 * bz), vec3(-bx + 1.25 * stepW, by + pad, 0.35 * bz)));

        dGap = min(dGap, sdBoxMinMax(pf, vec3(-bx - pad, -by - pad, bz - cutD), vec3(0.05 * bx, -by + 1.25 * stepW, bz + pad)));
        dGap = min(dGap, sdBoxMinMax(pf, vec3(bx - cutD, 0.05 * by, -bz - pad), vec3(bx + pad, by + pad, -bz + 1.25 * stepW)));

        dGap = min(dGap, sdBoxMinMax(pf, vec3(-0.10 * bx, -by - pad, -bz - pad), vec3(bx - 1.25 * stepW, -by + cutD, -bz + 1.25 * stepW)));
        dGap = min(dGap, sdBoxMinMax(pf, vec3(bx - 2.15 * stepW, -by - pad, -bz + 0.95 * stepW), vec3(bx - 0.95 * stepW, -by + cutD, 0.25 * bz)));
        dGap = min(dGap, sdBoxMinMax(pf, vec3(-bx - pad, -0.35 * by, -bz - pad), vec3(-bx + 1.25 * stepW, 0.40 * by, -bz + cutD)));

        if (-dGap > d) {
            d = -dGap;
            terraceId = 1.5;
        }
    }

    return d;
}

// The same, only the distance: normals, shadows and occlusion
float sdHopperBoxDistCore(vec3 p, vec3 s, vec3 b, float bevel, float stepScale, float maxStep, float invDenom, vec3 flip) {
    float dBox = length(max(s, 0.0)) + min(max(s.x, max(s.y, s.z)), 0.0);

    float m1 = max(s.x, max(s.y, s.z));
    float m3 = min(s.x, min(s.y, s.z));
    float m2 = (s.x + s.y + s.z) - m1 - m3;

    float height = m1;
    float inward = -m2;

    float stepW = 0.062 * stepScale;
    float stepD = 0.044 * stepScale;
    float lipW = stepW * 0.25;
    float lipH = stepD * 0.30;
    float cornerR = 0.002 * stepScale;

    float kProj = (inward * stepW - height * stepD) * invDenom;
    float kBase = clamp(floor(kProj), 0.0, maxStep - 1.0);

    float dMin = height + maxStep * stepD;

    for (int j = 0; j < 3; j++) {
        float fi = clamp(kBase + float(j - 1), 0.0, maxStep - 1.0);
        vec2 q = vec2(inward - (fi + 1.0) * stepW, height + fi * stepD) + cornerR;
        float dStep = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - cornerR;

        if (fi > 0.5) {
            vec2 qLip = vec2(
                abs(inward - (fi * stepW + lipW)) - lipW,
                height + fi * stepD - lipH
            ) + cornerR;
            float dLip = length(max(qLip, 0.0)) + min(max(qLip.x, qLip.y), 0.0) - cornerR;
            dStep = min(dStep, dLip);
        }

        dMin = min(dMin, dStep);
    }

    float d = max(dMin, dBox) - bevel;

    float pad = 0.02 * stepScale;
    if (maxStep >= 2.5 && d < pad * 1.5) {
        vec3 pf = p * flip;
        float cutD = 1.55 * stepD;
        float bx = b.x;
        float by = b.y;
        float bz = b.z;
        float dGap = 1e5;

        dGap = min(dGap, sdBoxMinMax(pf, vec3(-0.12 * bx, by - cutD, bz - 1.25 * stepW), vec3(bx - 1.25 * stepW, by + pad, bz + pad)));
        dGap = min(dGap, sdBoxMinMax(pf, vec3(bx - 2.15 * stepW, by - cutD, -0.25 * bz), vec3(bx - 0.95 * stepW, by + pad, bz - 0.95 * stepW)));
        dGap = min(dGap, sdBoxMinMax(pf, vec3(-bx - pad, by - cutD, -0.35 * bz), vec3(-bx + 1.25 * stepW, by + pad, 0.35 * bz)));

        dGap = min(dGap, sdBoxMinMax(pf, vec3(-bx - pad, -by - pad, bz - cutD), vec3(0.05 * bx, -by + 1.25 * stepW, bz + pad)));
        dGap = min(dGap, sdBoxMinMax(pf, vec3(bx - cutD, 0.05 * by, -bz - pad), vec3(bx + pad, by + pad, -bz + 1.25 * stepW)));

        dGap = min(dGap, sdBoxMinMax(pf, vec3(-0.10 * bx, -by - pad, -bz - pad), vec3(bx - 1.25 * stepW, -by + cutD, -bz + 1.25 * stepW)));
        dGap = min(dGap, sdBoxMinMax(pf, vec3(bx - 2.15 * stepW, -by - pad, -bz + 0.95 * stepW), vec3(bx - 0.95 * stepW, -by + cutD, 0.25 * bz)));
        dGap = min(dGap, sdBoxMinMax(pf, vec3(-bx - pad, -0.35 * by, -bz - pad), vec3(-bx + 1.25 * stepW, 0.40 * by, -bz + cutD)));

        d = max(d, -dGap);
    }

    return d;
}

// A quick push for each terrace, then a pause
float stepGrowthCurve(float raw, float steps) {
    float s = raw * steps;
    return (floor(s) + smoothstep(0.0, 0.30, fract(s))) / steps;
}

float randFromKey(float k, float salt) {
    vec3 seed = vec3(
        fract(k * 0.1731 + salt * 0.371),
        fract(k * 0.3197 + salt * 0.613),
        fract(k * 0.6180339 + salt * 0.197)
    ) * 127.1 + 19.3;
    return hash13(seed);
}

// Crystals born one after the other: they grow, move away and vanish
void prepareCrystals(float t, vec3 ro) {
    const float DT_GEN = 1.45;
    const float GROWTH_RATE = 0.044;
    float maxAge = float(crystals) * DT_GEN;

    float kHead = floor(t / DT_GEN);
    float levY = 0.03 * sin(t * 0.7);
    float maxBound = 0.40;

    for (int slot = 0; slot < 18; slot++) {
        gCrys[slot] = vec4(0.0);
        gSize[slot] = vec4(0.0);
        gRot[slot] = vec4(1.0, 0.0, 1.0, 0.0);
        gMeta[slot] = vec4(1.0);
        gFlip[slot] = vec4(1.0);
        gOc[slot] = vec4(0.0);

        float k = kHead - 17.0 + float(slot);
        float age = t - k * DT_GEN;

        if (age > 0.0 && age < maxAge) {
            float camScale = exp(-GROWTH_RATE * age);
            float fadeOut = 1.0 - smoothstep(maxAge - 3.2, maxAge, age);

            if (fadeOut > 0.02) {
                float r1 = randFromKey(k, 1.0);
                float r2 = randFromKey(k, 2.0);
                float r3 = randFromKey(k, 3.0);
                float r4 = randFromKey(k, 4.0);
                float r5 = randFromKey(k, 5.0);
                float r6 = randFromKey(k, 6.0);
                float r7 = randFromKey(k, 7.0);
                float r8 = randFromKey(k, 8.0);
                float r9 = randFromKey(k, 9.0);

                float growRaw = clamp(age / 6.4, 0.0, 1.0);
                float g = stepGrowthCurve(growRaw, 6.0);

                vec3 bTarget = vec3(0.44 + 0.24 * r5, 0.40 + 0.24 * r6, 0.44 + 0.24 * r7);
                vec3 b = mix(vec3(0.035), bTarget, g) * camScale * fadeOut;

                if (b.x > 0.01) {
                    float bevel = mix(0.0022, 0.0040, g) * camScale;
                    vec3 dir = normalize(vec3(r1 - 0.5, r2 - 0.5, r3 - 0.5) + vec3(0.001, 0.002, -0.001));
                    float rad = (0.06 + 0.88 * pow(r4, 0.85)) * camScale * fadeOut;
                    vec3 cPos = dir * rad + vec3(0.0, levY, 0.0);

                    float yawK = (r8 < 0.65) ? floor(r8 * 6.0) * 1.5707963 : (r8 - 0.5) * TAU;
                    float pitchK = (r9 < 0.70) ? 0.22 * (r9 - 0.35) : (r9 - 0.5) * 1.35;
                    float sphR = length(b) + bevel + 0.025 * camScale;

                    float stepW = 0.062 * camScale;
                    float stepD = 0.044 * camScale;
                    float minDim = min(b.x, min(b.y, b.z));
                    float maxDim = max(b.x, max(b.y, b.z));
                    float medDim = (b.x + b.y + b.z) - minDim - maxDim;
                    float maxByW = floor(max(medDim - 0.015 * camScale, stepW) / stepW);
                    float maxByD = floor(max(minDim * 0.85, stepD) / stepD);
                    float maxStep = max(min(maxByW, maxByD), 1.0);
                    float invDenom = 1.0 / max(stepW * stepW + stepD * stepD, 1e-7);

                    vec3 oc = ro - cPos;
                    float rPad = sphR + 0.015;

                    gCrys[slot] = vec4(cPos, sphR);
                    gSize[slot] = vec4(b, bevel);
                    gRot[slot] = vec4(cos(yawK), sin(yawK), cos(pitchK), sin(pitchK));
                    gMeta[slot] = vec4(
                        camScale,
                        maxStep,
                        mod(mod(k, 29.0) + 29.0, 29.0),
                        r4 * 0.55
                    );
                    gFlip[slot] = vec4(
                        r5 > 0.5 ? 1.0 : -1.0,
                        r6 > 0.5 ? 1.0 : -1.0,
                        r7 > 0.5 ? 1.0 : -1.0,
                        invDenom
                    );
                    gOc[slot] = vec4(oc, dot(oc, oc) - rPad * rPad);

                    maxBound = max(maxBound, length(cPos) + sphR);
                }
            }
        }
    }

    gBoundSphere = vec4(0.0, levY, 0.0, min(maxBound + 0.06, 2.40));
}

// Only the crystals of the mask. matData: terrace, crystal, distance from its center, scale
float mapSceneMasked(vec3 p, uint mask, out vec4 matData) {
    float dBest = 1e5;
    matData = vec4(0.0);
    uint bit = 1u;

    for (int slot = 0; slot < 18; slot++) {
        if ((mask & bit) != 0u) {
            vec4 crys = gCrys[slot];
            if (crys.w > 0.0) {
                vec3 q = p - crys.xyz;
                if (length(q) - crys.w < dBest) {
                    vec4 rot = gRot[slot];
                    q.xz = vec2(rot.x * q.x - rot.y * q.z, rot.y * q.x + rot.x * q.z);
                    q.xy = vec2(rot.z * q.x - rot.w * q.y, rot.w * q.x + rot.z * q.y);

                    vec4 sz = gSize[slot];
                    vec3 s = abs(q) - sz.xyz;
                    float dCheb = max(s.x, max(s.y, s.z)) - sz.w;
                    if (dCheb < dBest) {
                        vec4 meta = gMeta[slot];
                        vec4 flp = gFlip[slot];
                        float tid = 0.0;
                        float d = sdHopperBoxCore(q, s, sz.xyz, sz.w, meta.x, meta.y, flp.w, flp.xyz, tid);
                        if (d < dBest) {
                            dBest = d;
                            matData = vec4(tid, meta.z, length(q) + meta.w, meta.x);
                        }
                    }
                }
            }
        }
        bit <<= 1u;
    }

    return dBest;
}

float mapDistMasked(vec3 p, uint mask) {
    float dBest = 1e5;
    uint bit = 1u;

    for (int slot = 0; slot < 18; slot++) {
        if ((mask & bit) != 0u) {
            vec4 crys = gCrys[slot];
            if (crys.w > 0.0) {
                vec3 q = p - crys.xyz;
                if (length(q) - crys.w < dBest) {
                    vec4 rot = gRot[slot];
                    q.xz = vec2(rot.x * q.x - rot.y * q.z, rot.y * q.x + rot.x * q.z);
                    q.xy = vec2(rot.z * q.x - rot.w * q.y, rot.w * q.x + rot.z * q.y);

                    vec4 sz = gSize[slot];
                    vec3 s = abs(q) - sz.xyz;
                    float dCheb = max(s.x, max(s.y, s.z)) - sz.w;
                    if (dCheb < dBest) {
                        vec4 meta = gMeta[slot];
                        vec4 flp = gFlip[slot];
                        float d = sdHopperBoxDistCore(q, s, sz.xyz, sz.w, meta.x, meta.y, flp.w, flp.xyz);
                        dBest = min(dBest, d);
                    }
                }
            }
        }
        bit <<= 1u;
    }

    return dBest;
}

// Normal from 4 samples, and curvature to find the edges
vec3 calcNormalAndCurvature(vec3 p, uint nearMask, float pxWorld, out float curvature) {
    float eps = clamp(pxWorld * 0.45, 0.00055, 0.0014);
    vec3 n = vec3(0.0);
    float dSum = 0.0;

    for (int i = 0; i < 4; i++) {
        vec3 k = vec3(1.0, 1.0, 1.0);
        if (i == 0) k = vec3(1.0, -1.0, -1.0);
        else if (i == 1) k = vec3(-1.0, -1.0, 1.0);
        else if (i == 2) k = vec3(-1.0, 1.0, -1.0);

        float d = mapDistMasked(p + k * eps, nearMask);
        n += k * d;
        dSum += d;
    }

    curvature = smoothstep(0.08, 0.65, (dSum / max(eps, 1e-4)) * 0.312);
    return normalize(n);
}

vec3 calcNormalSimple(vec3 p, uint mask) {
    const float eps = 0.0014;
    vec3 n = vec3(0.0);
    for (int i = 0; i < 4; i++) {
        vec3 k = vec3(1.0, 1.0, 1.0);
        if (i == 0) k = vec3(1.0, -1.0, -1.0);
        else if (i == 1) k = vec3(-1.0, -1.0, 1.0);
        else if (i == 2) k = vec3(-1.0, 1.0, -1.0);
        n += k * mapDistMasked(p + k * eps, mask);
    }
    return normalize(n);
}

// Mask of the crystals touched by the ray, then over-relaxed sphere tracing
float raymarch(vec3 ro, vec3 rd, float maxDist, float pxCone, out vec4 matData) {
    matData = vec4(0.0);

    vec3 ocG = ro - gBoundSphere.xyz;
    float bG = dot(ocG, rd);
    float cG = dot(ocG, ocG) - gBoundSphere.w * gBoundSphere.w;
    float discG = bG * bG - cG;
    if (discG < 0.0) {
        return -1.0;
    }
    float sqrtG = sqrt(discG);
    if (min(maxDist, -bG + sqrtG) <= max(0.0, -bG - sqrtG)) {
        return -1.0;
    }

    uint rayMask = 0u;
    float tStart = maxDist;
    float tEnd = 0.0;
    uint bit = 1u;

    for (int slot = 0; slot < 18; slot++) {
        if (gCrys[slot].w > 0.0) {
            vec4 oc = gOc[slot];
            float b = dot(oc.xyz, rd);
            float disc = b * b - oc.w;
            if (disc > 0.0) {
                float sh = sqrt(disc);
                float t0 = max(0.0, -b - sh);
                float t1 = min(maxDist, -b + sh);
                if (t0 < t1) {
                    rayMask |= bit;
                    tStart = min(tStart, t0);
                    tEnd = max(tEnd, t1);
                }
            }
        }
        bit <<= 1u;
    }

    if (rayMask == 0u || tStart >= tEnd) {
        return -1.0;
    }

    float dO = tStart;
    float omega = 1.25;
    float prevR = 0.0;
    float stepLen = 0.0;

    for (int i = 0; i < MAX_STEPS; i++) {
        vec3 p = ro + rd * dO;
        float dS = mapSceneMasked(p, rayMask, matData);
        bool sorFail = stepLen > 0.0 && omega > 1.0 && (dS + prevR) < stepLen;
        if (sorFail) {
            dO += prevR - stepLen;
            omega = 1.0;
            prevR = 0.0;
            stepLen = 0.0;
        } else {
            float surfEps = max(0.00035, dO * pxCone);
            if (dS < surfEps) {
                return dO;
            }
            omega = (dS > 0.025) ? 1.25 : 1.0;
            prevR = dS;
            stepLen = dS * omega;
            dO += stepLen;
        }
        if (dO > tEnd) {
            break;
        }
    }

    return -1.0;
}

// One bounce between the crystals
float raymarchReflection(vec3 ro, vec3 rd, uint reflMask, float tStart, float tEnd, out vec4 matData) {
    matData = vec4(0.0);
    if (reflMask == 0u) {
        return -1.0;
    }

    float dO = tStart;
    for (int i = 0; i < 18; i++) {
        vec3 p = ro + rd * dO;
        float dS = mapSceneMasked(p, reflMask, matData);
        if (dS < 0.0022) {
            return dO;
        }
        dO += dS;
        if (dO > tEnd) {
            break;
        }
    }
    return -1.0;
}

float calcSoftShadow(vec3 ro, vec3 rd, uint shMask, float k) {
    if (shMask == 0u) {
        return 1.0;
    }
    float res = 1.0;
    float dO = 0.008;
    for (int i = 0; i < 14; i++) {
        float h = mapDistMasked(ro + rd * dO, shMask);
        if (h < 0.0007) {
            return 0.0;
        }
        res = min(res, k * h / dO);
        dO += clamp(h * 0.85, 0.006, 0.14);
        if (dO > 2.4) {
            break;
        }
    }
    return clamp(res, 0.0, 1.0);
}

float calcAO(vec3 pos, vec3 nor, uint aoMask) {
    float occ = 0.0;
    float sca = 1.0;
    for (int i = 0; i < 4; i++) {
        float fi = float(i);
        float h = 0.016 + 0.055 * fi + 0.032 * fi * fi;
        float d = mapDistMasked(pos + h * nor, aoMask);
        occ += max(h - d, 0.0) * sca;
        sca *= 0.68;
    }
    return clamp(1.0 - 2.35 * occ, 0.04, 1.0);
}

// Interference of a thin layer of oxide (Bi2O3)
vec3 thinFilmIridescence(float cosTheta, float filmNm) {
    const float nFilm = 2.24;
    float sinT2 = (1.0 - cosTheta * cosTheta) / (nFilm * nFilm);
    float cosT = sqrt(max(1.0 - sinT2, 0.001));
    float opd = 2.0 * nFilm * filmNm * cosT;

    vec3 lambda = vec3(640.0, 532.0, 452.0);
    vec3 phase = TAU * opd / lambda + vec3(0.35, 0.60, 0.90);

    float coherence = max(exp(-0.00016 * opd), 0.65);
    vec3 interference = 0.5 + 0.5 * coherence * cos(phase);

    vec3 metalBase = vec3(0.94, 0.86, 0.90);
    float fresnel = pow(clamp(1.0 - cosTheta, 0.0, 1.0), 3.2);

    vec3 filmTint = mix(vec3(0.08, 0.05, 0.12), vec3(1.24, 1.12, 1.26), interference);
    return mix(filmTint * metalBase, metalBase * (0.68 + 0.48 * interference), fresnel * 0.35);
}

// Thickness of the oxide in nanometers
float computeFilmThickness(vec3 pos, vec4 matData, float t) {
    float terrace = matData.x;
    float crystal = matData.y;
    float radial = matData.z;

    vec3 gp = pos * 3.1 + vec3(0.0, t * 0.07, 0.0);
    float gyroid1 = dot(sin(gp), cos(gp.yzx));
    vec3 gp2 = gp * 2.07 + gyroid1 * 0.65;
    float gyroid2 = dot(sin(gp2), cos(gp2.zxy));
    float swirl = gyroid1 * 0.65 + gyroid2 * 0.35;

    float crystalOffset = fract(crystal * 0.381966) * 95.0;
    float thickness = 88.0 + film + 105.0 * smoothstep(0.0, 1.45, radial);
    thickness += min(terrace, 12.0) * 14.0;
    thickness += crystalOffset;
    thickness += swirl * 22.0;
    thickness += 14.0 * sin(t * 0.55 - radial * 2.4 + terrace * 0.75);
    return max(thickness, 55.0);
}

// Lights of a photo studio
vec3 sampleStudioEnv(vec3 R, float t) {
    vec3 env = vec3(0.012, 0.014, 0.024);

    env += mix(vec3(0.010, 0.007, 0.020), vec3(0.042, 0.054, 0.092), smoothstep(-0.6, 0.8, R.y));

    vec3 keyDir = normalize(vec3(0.45, 0.80, 0.40));
    float kDot = dot(R, keyDir);
    if (kDot > 0.25) {
        vec3 keyU = normalize(cross(vec3(0.0, 0.0, 1.0), keyDir));
        vec3 keyV = cross(keyDir, keyU);
        vec2 ku = vec2(dot(R, keyU), dot(R, keyV)) / kDot;
        vec2 kBox = 1.0 - smoothstep(vec2(0.41, 0.29), vec2(0.48, 0.36), abs(ku));
        float bar = 1.0 - smoothstep(0.015, 0.032, abs(ku.x)) * 0.65;
        env += vec3(3.15, 2.95, 2.65) * (kBox.x * kBox.y * bar);
    }

    float ct = cos(t * 0.35);
    float st = sin(t * 0.35);
    vec3 cyanDir = normalize(vec3(ct, 0.24, st));
    float cDot = dot(R, cyanDir);
    if (cDot > 0.25) {
        vec3 cU = vec3(-st, 0.0, ct);
        vec3 cV = cross(cyanDir, cU);
        vec2 cu = vec2(dot(R, cU), dot(R, cV)) / cDot;
        vec2 cBox = 1.0 - smoothstep(vec2(0.46, 0.09), vec2(0.56, 0.15), abs(cu));
        env += vec3(0.38, 1.65, 2.55) * (cBox.x * cBox.y);
    }

    vec3 magDir = normalize(vec3(-0.70, -0.35, -0.62));
    float magPanel = smoothstep(0.68, 0.96, dot(R, magDir));
    env += vec3(2.25, 0.88, 1.22) * magPanel;

    float horizonLine = exp(-18.0 * abs(R.y - 0.08));
    env += vec3(0.30, 0.32, 0.45) * horizonLine;

    return env;
}

vec3 shadeBismuth(vec3 pos, vec3 V, vec3 N, float curvature, vec4 matData, float t, float pxWorld, uint aoMask) {

    float aaFactor = clamp(curvature * 0.45 + smoothstep(0.002, 0.012, pxWorld) * 0.55, 0.0, 0.88);
    float grainMask = (1.0 - aaFactor) * (1.0 - smoothstep(0.0025, 0.009, pxWorld));
    if (grainMask > 0.02) {
        vec3 gp = pos * 26.0;
        vec3 microG = vec3(
            cos(gp.x) * sin(gp.y * 0.5 + gp.z * 0.5),
            cos(gp.y) * sin(gp.z * 0.5 + gp.x * 0.5),
            cos(gp.z) * sin(gp.x * 0.5 + gp.y * 0.5)
        );
        N = normalize(N + microG * (0.014 * grainMask));
    }

    vec3 L1 = normalize(vec3(1.8, 2.5, 2.0));
    vec3 R = reflect(-V, N);

    uint shMask = 0u;
    uint reflMask = 0u;
    float tReflStart = 2.4;
    float tReflEnd = 0.012;
    uint bit = 1u;

    for (int slot = 0; slot < 18; slot++) {
        vec4 crys = gCrys[slot];
        if (crys.w > 0.0) {
            vec3 oc = pos - crys.xyz;
            float d2 = dot(oc, oc);
            float sphR = crys.w;

            float rSh = sphR + 0.245;
            float bSh = dot(oc, L1);
            float dSh = bSh * bSh - (d2 - rSh * rSh);
            if (dSh > 0.0) {
                float sSh = sqrt(dSh);
                if ((-bSh + sSh) > 0.0 && (-bSh - sSh) < 2.45) {
                    shMask |= bit;
                }
            }

            float rRf = sphR + 0.025;
            float bRf = dot(oc, R);
            float dRf = bRf * bRf - (d2 - rRf * rRf);
            if (dRf > 0.0) {
                float sRf = sqrt(dRf);
                float t0 = max(0.012, -bRf - sRf);
                float t1 = min(2.4, -bRf + sRf);
                if (t0 < t1) {
                    reflMask |= bit;
                    tReflStart = min(tReflStart, t0);
                    tReflEnd = max(tReflEnd, t1);
                }
            }
        }
        bit <<= 1u;
    }

    float cosTheta = clamp(dot(N, V), 0.0, 1.0);
    float filmNm = computeFilmThickness(pos, matData, t);
    vec3 iridescence = thinFilmIridescence(cosTheta, filmNm);

    float ao = calcAO(pos, N, aoMask);
    float terraceDepthShade = 1.0 - 0.50 * smoothstep(1.2, 8.5, matData.x);
    float innerOcc = ao * ao * mix(0.45, 1.0, terraceDepthShade);

    float sh1 = calcSoftShadow(pos + N * 0.004, L1, shMask, 10.0);
    vec3 H1 = normalize(L1 + V);
    float ndl1 = max(dot(N, L1), 0.0);
    float specExp1 = mix(92.0, 16.0, aaFactor);
    float spec1 = pow(max(dot(N, H1), 0.0), specExp1) * mix(1.75, 0.72, aaFactor);

    vec3 L2 = normalize(vec3(cos(t * 0.35) * 2.5, 0.8, sin(t * 0.35) * 2.5));
    vec3 H2 = normalize(L2 + V);
    float ndl2 = max(dot(N, L2), 0.0);
    float spec2 = pow(max(dot(N, H2), 0.0), mix(54.0, 12.0, aaFactor)) * mix(0.90, 0.45, aaFactor);

    vec3 L3 = normalize(vec3(-1.6, -1.3, -1.2));
    vec3 H3 = normalize(L3 + V);
    float ndl3 = max(dot(N, L3), 0.0);
    float spec3 = pow(max(dot(N, H3), 0.0), mix(40.0, 10.0, aaFactor)) * mix(0.60, 0.32, aaFactor);

    vec3 direct = vec3(0.0);
    direct += (iridescence * 0.14 * ndl1 + iridescence * spec1) * vec3(1.05, 1.00, 0.96) * sh1 * ao;
    direct += (iridescence * 0.08 * ndl2 + iridescence * spec2) * vec3(0.45, 0.85, 1.15) * innerOcc;
    direct += (iridescence * 0.08 * ndl3 + iridescence * spec3) * vec3(1.15, 0.55, 0.85) * innerOcc;

    vec3 envCol = sampleStudioEnv(R, t);

    if (reflMask != 0u && tReflStart < tReflEnd) {
        vec4 reflMat;
        float tRefl = raymarchReflection(pos + N * 0.005, R, reflMask, tReflStart, tReflEnd, reflMat);
        if (tRefl > 0.0) {
            vec3 hitR = pos + N * 0.005 + R * tRefl;
            vec3 NR = calcNormalSimple(hitR, reflMask);
            float cosR = clamp(dot(NR, -R), 0.0, 1.0);
            float filmR = computeFilmThickness(hitR, reflMat, t);
            vec3 iridR = thinFilmIridescence(cosR, filmR);
            vec3 envR = sampleStudioEnv(reflect(R, NR), t);
            float bounceDark = 0.25 + 0.55 * smoothstep(0.0, 0.50, tRefl);
            envCol = mix(envCol, iridR * (0.14 + 0.65 * envR) * bounceDark, 0.86);
        }
    }

    float fresnel = 0.26 + 0.74 * pow(clamp(1.0 - cosTheta, 0.0, 1.0), 4.0);
    vec3 reflected = iridescence * envCol * fresnel * (ao * terraceDepthShade);
    float edgeAa = 1.0 - 0.50 * smoothstep(0.003, 0.014, pxWorld);
    vec3 edgeGlint = iridescence * curvature * (0.35 + 0.65 * sh1 * max(dot(N, L1), 0.15)) * 0.56 * ao * edgeAa;

    return direct + reflected * 1.15 + edgeGlint;
}

// Halo and floating dust
vec3 renderBackground(vec2 uv, float t) {
    float radial = length(uv);
    vec3 bg = mix(vec3(0.016, 0.018, 0.036), vec3(0.003, 0.004, 0.009), smoothstep(0.0, 1.05, radial));

    float halo = exp(-3.4 * radial * radial);
    vec3 haloTint = mix(
        vec3(0.18, 0.06, 0.24),
        vec3(0.05, 0.18, 0.26),
        0.5 + 0.5 * sin(t * 0.4 + uv.x * 2.0)
    );
    bg += haloTint * halo * 0.36;

    for (int i = 0; i < 14; i++) {
        float fi = float(i);
        vec2 seed = vec2(sin(fi * 12.9898), cos(fi * 78.233));
        vec2 dir = normalize(fract(seed * 4.37) - 0.5 + vec2(0.001, -0.002));
        float zCycle = fract(fi * 0.27 - t * 0.045);
        vec2 pos = dir * mix(0.14, 1.15, zCycle) * vec2(1.4, 1.0);
        float d = length(uv - pos);
        float size = mix(0.003, 0.013, zCycle);
        float mote = 1.0 - smoothstep(0.0, size, d);
        float fadeZ = sin(PI * zCycle);
        float twinkle = 0.45 + 0.55 * sin(t * 1.8 + fi * 2.1);
        vec3 moteCol = 0.5 + 0.5 * cos(TAU * (fi * 0.17 + t * 0.05 + vec3(0.0, 0.33, 0.67)));
        bg += moteCol * mote * mote * fadeZ * twinkle * 0.24;
    }

    return bg;
}

vec3 acesToneMap(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec4 render(vec2 uv) {
    vec2 fragCoord = uv * resolution;
    float minRes = min(resolution.x, resolution.y);
    vec2 p = (fragCoord - 0.5 * resolution) / minRes;
    float t = time * speed;

    // Camera around the crystals
    float yaw = t * 0.26 + turn * TAU;
    float pitch = clamp(0.38 + 0.14 * sin(t * 0.21) + tilt, -1.4, 1.4);
    float camDist = 3.55 / zoom;
    vec3 ro = vec3(
        camDist * cos(pitch) * sin(yaw),
        camDist * sin(pitch),
        camDist * cos(pitch) * cos(yaw)
    );
    vec3 fwd = normalize(-ro);
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
    vec3 up = cross(fwd, right);
    prepareCrystals(t, ro);

    vec3 rd = normalize(fwd * 1.48 + right * p.x + up * p.y);
    float pxAngle = 1.0 / (1.48 * max(minRes, 1.0));
    float pxCone = 0.38 * pxAngle;

    vec4 matData;
    float hitT = raymarch(ro, rd, MAX_DIST, pxCone, matData);

    vec3 col;
    if (hitT > 0.0) {
        vec3 hitPos = ro + rd * hitT;
        float pxWorld = hitT * pxAngle;

        uint nearMask = 0u;
        uint aoMask = 0u;
        uint bit = 1u;
        for (int slot = 0; slot < 18; slot++) {
            vec4 crys = gCrys[slot];
            if (crys.w > 0.0) {
                float surfBound = length(hitPos - crys.xyz) - crys.w;
                if (surfBound < 0.50) {
                    aoMask |= bit;
                    if (surfBound < 0.025) {
                        nearMask |= bit;
                    }
                }
            }
            bit <<= 1u;
        }
        if (nearMask == 0u) {
            nearMask = 0x3FFFFu;
        }

        float curvature = 0.0;
        vec3 N = calcNormalAndCurvature(hitPos, nearMask, pxWorld, curvature);
        vec3 V = -rd;

        col = shadeBismuth(hitPos, V, N, curvature, matData, t, pxWorld, aoMask);

        float rim = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 3.0);
        col += thinFilmIridescence(0.15, 165.0 + 75.0 * sin(t * 0.45)) * rim * 0.16;
    } else {
        if (!background) return vec4(0.0);
        col = renderBackground(p, t);
    }

    float vig = 1.0 - 0.24 * dot(p, p);
    col *= clamp(vig, 0.0, 1.0);

    col = acesToneMap(col * exposure);
    col = pow(max(col, 0.0), vec3(1.0 / 2.2));

    col += (hash13(vec3(fragCoord, floor(time * 60.0))) - 0.5) / 255.0;

    return vec4(clamp(col, 0.0, 1.0), 1.0);
}
