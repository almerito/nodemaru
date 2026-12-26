// @label Kaleido Fog
// @category scenes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Rings of fire in the fog

uniform float speed;   // 0..3 = 1
uniform float glow;    // 0..2 = 1
uniform float distort; // 1..10 = 3

mat2 rot2d(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}
vec3 palette(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
  return a + b * cos(6.28318 * (c * t + d));
}

vec4 render(vec2 st) {
    vec2 uv = (st * 2.0 - 1.0) * vec2(resolution.x / resolution.y, 1.0);
    float t = time * speed * 0.125;

    // Camera setup
    float o_cam = 2.09439;
    vec3 ro = 3.0 * vec3(cos(t - o_cam), cos(t), cos(t + o_cam));
    vec3 ta = vec3(0.0);

    // Ray direction
    vec3 f = normalize(ta - ro);
    vec3 r = normalize(cross(vec3(0,1,0), f));
    vec3 u_cam = cross(f, r);
    vec3 rd = normalize(f * 0.95 + uv.x * r + uv.y * u_cam);

    vec3 col = vec3(0.0);
    float dO = 0.0;
    float o_dist = 2.09439;

    // Raymarching
    for(int i=0; i<100; i++) {
        vec3 p = ro + rd * dO;

        // Distort with rotations
        vec3 p_dist = p;
        float t_dist = distort * length(p_dist) - 0.5 * time * speed;

        p_dist.xy = rot2d(t_dist - o_dist) * p_dist.xy;
        p_dist.yz = rot2d(t_dist) * p_dist.yz;
        p_dist.zx = rot2d(t_dist + o_dist) * p_dist.zx;

        p_dist = fract(0.8 * p_dist) - 0.5;

        // Distance calculation
        float d_xz = length(p_dist.xz) - 0.5;
        float k = 0.25;
        float dS = k * length(vec2(d_xz, p_dist.y)) + 0.0001;

        if(abs(dS) < 0.0001 || dO > 50.0) break;
        dO += dS;
    }

    if(dO < 50.0) {
        vec3 p = ro + rd * dO;

        // Coloring
        float v = exp(-0.31 * length(p));
        v = smoothstep(0.0, 1.0, v);
        v *= v;

        // Palette using helper
        float pal_t = 0.77 + 0.15 * length(p);
        vec3 color_pal = palette(pal_t, vec3(1.0), vec3(1.0), vec3(1.0), 0.8 * vec3(0,1,2)/3.0);

        col = v * color_pal * glow;
    }

    return vec4(col, 1.0);
}
