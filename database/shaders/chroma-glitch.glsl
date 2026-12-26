// @label Chroma Glitch
// @category stylize
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Broken blocks with a trail of split colors

uniform sampler2D image;
uniform float glitchAmount; // 0..1 = 0.1
uniform float numSamples;   // 0..10 = 10

float hash22(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
    vec2 uv = frag.xy / resolution.xy;

    float rnd0 = hash22(floor(vec2(time * 100.0, time * 100.0) * 6.0) / 6.0);
    float gnm = clamp(glitchAmount, 0.0, 1.0);
    float r0 = clamp((1.0 - gnm) * 0.7 + rnd0, 0.0, 1.0);

    float truncX = floor(uv.x * 10.0 * r0) / (10.0 * r0);
    float rnd1 = hash22(vec2(truncX, time));
    float r1 = 0.5 - 0.5 * gnm + rnd1;
    r1 = 1.0 - max(0.0, min(r1, 0.9999999));

    float truncY = floor(uv.y * 40.0 * r1) / (40.0 * r1);
    float rnd2 = hash22(vec2(truncY, time));
    float r2 = clamp(rnd2, 0.0, 1.0);

    float pxrnd = hash22(uv + time);
    float ofs = 0.05 * r2 * gnm * (rnd0 > 0.5 ? 1.0 : -1.0);
    ofs += 0.5 * pxrnd * ofs;

    float truncY2 = floor(uv.y * 10.0 * r0) / (10.0 * r0);
    float rnd3 = hash22(vec2(truncY2, time));
    uv.y += 0.1 * (1.0 - clamp(rnd3 + 0.8, 0.0, 1.0) - 0.1) * gnm;

    vec4 sum = vec4(0.0);
    vec3 wsum = vec3(0.0);
    float ns = max(1.0, numSamples);

    for(float i = 0.0; i < 20.0; i += 1.0) {
      if(i >= ns) break;
      float t = i / ns;
      vec2 sampleUV = uv;
      sampleUV.x = clamp(sampleUV.x + ofs * t, 0.0, 1.0);

      vec4 sampleCol = texture(image, sampleUV);

      float lo = step(t, 0.5);
      float hi = 1.0 - lo;
      float remapped = clamp((t - 1.0/6.0) / (5.0/6.0 - 1.0/6.0), 0.0, 1.0);
      float w = clamp(1.0 - abs(2.0 * remapped - 1.0), 0.0, 1.0);
      float neg_w = 1.0 - w;
      vec3 s = vec3(lo, 1.0, hi) * vec3(neg_w, w, neg_w);
      s = pow(s, vec3(1.0 / 2.2));

      sampleCol.rgb *= s;
      sum += sampleCol;
      wsum += s;
    }

    sum.rgb /= max(wsum, vec3(0.001));
    sum.a /= ns;

    return vec4(sum.rgb, color.a);
}
