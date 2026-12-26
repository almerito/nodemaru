// @label Icosahedron
// @category scenes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Small lights which move and change color in the dark

uniform float speed; // 0..3 = 1
uniform float size;  // 0.1..3 = 1
uniform float glow;  // 0.001..0.05 = 0.005

mat2 rot2d(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

vec4 render(vec2 st) {
    vec2 uv = (st * 2.0 - 1.0) * vec2(resolution.x / resolution.y, 1.0);
    float t = time * speed;
    vec3 col = vec3(0.0);

    // Camera setup
    vec3 ro = vec3(0.0, 0.0, -2.5 / size);
    vec3 rd = normalize(vec3(uv, 1.0));

    // Rotation matrix using helper
    mat2 rot = rot2d(t * 0.2);
    mat2 rotInner = rot2d(t * 0.1);
    mat2 rotFixed = mat2(0.8, 0.6, -0.6, 0.8);

    float t_ray = 0.0;

    // Raymarching Loop
    for(int i=0; i<40; i++) {
        vec3 p = ro + rd * t_ray;

        // Scene Rotation
        p.xz *= rot;
        p.xy *= rot;

        // KIFS Fractaling
        float scale = 1.0;
        for(int j=0; j<4; j++) {
            p = abs(p) - vec3(0.5, 1.0, 0.5) * size;
            p.xy *= rotInner;
            p.xz *= rotFixed;
            scale *= 0.7;
        }

        // Distance function
        float d = length(max(abs(p) - vec3(0.1), 0.0));
        d = abs(d) - 0.005;

        // Glow accumulation
        vec3 pal = 0.5 + 0.5 * cos(vec3(0,2,4) + length(p)*2.0 + t);
        float brightness = glow / (0.005 + abs(d));

        col += pal * brightness * 0.1;

        // Advance ray
        t_ray += max(abs(d) * 0.5, 0.02);
    }

    // Tone mapping
    col = col / (1.0 + col);
    col = pow(col, vec3(0.8));

    return vec4(col, 1.0);
}
