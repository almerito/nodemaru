// @label Chromatic Glitch
// @category stylize
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Broken blocks with red and blue moved apart

uniform sampler2D image;
uniform float intensity; // 0..1 = 0.1
uniform float speed;     // 0..10 = 1

float hash22(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
    vec2 uv = frag.xy / resolution.xy;
    float tm = mod(time * speed * 100.0, 32.0) / 110.0;
    float gnm = clamp(intensity, 0.0, 1.0);

    // Random using helper
    float rnd0 = hash22(floor(vec2(tm, tm) * 6.0) / 6.0);
    float r0 = clamp((1.0 - gnm) * 0.7 + rnd0, 0.0, 1.0);
    float rnd1 = hash22(vec2(floor(uv.x * 10.0 * r0) / (10.0 * r0), tm));
    float r1 = 0.5 - 0.5 * gnm + rnd1;
    r1 = 1.0 - max(0.0, min(r1, 0.9999999));
    float rnd2 = hash22(vec2(floor(uv.y * 40.0 * r1) / (40.0 * r1), tm));
    float r2 = clamp(rnd2, 0.0, 1.0);
    float rnd3 = hash22(vec2(floor(uv.y * 10.0 * r0) / (10.0 * r0), tm));
    float r3 = (1.0 - clamp(rnd3 + 0.8, 0.0, 1.0)) - 0.1;
    float pxrnd = hash22(uv + tm);

    float ofs = 0.05 * r2 * intensity * (rnd0 > 0.5 ? 1.0 : -1.0);
    ofs += 0.5 * pxrnd * ofs;
    uv.y += 0.1 * r3 * intensity;

    // Chromatic sampling
    vec2 uvR = vec2(clamp(uv.x + ofs, 0.0, 1.0), uv.y);
    vec2 uvG = vec2(clamp(uv.x + ofs * 0.5, 0.0, 1.0), uv.y);
    vec2 uvB = vec2(clamp(uv.x, 0.0, 1.0), uv.y);

    float rr = texture(image, uvR).r;
    float gg = texture(image, uvG).g;
    float bb = texture(image, uvB).b;

    return vec4(rr, gg, bb, color.a);
}
