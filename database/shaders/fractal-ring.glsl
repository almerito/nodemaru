// @label Fractal Ring
// @category scenes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Rings which turn one inside the other, with a violet light

uniform float speed;      // 0..3 = 1
uniform float zoom;       // 0.1..2 = 1
uniform float complexity; // 3..30 = 15

mat2 rot2d(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}
float sdBox3(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

vec4 render(vec2 st) {
    vec2 uv = (st * 2.0 - 1.0) * vec2(resolution.x / resolution.y, 1.0);
    float t = time * speed;

    vec3 ro = vec3(0.0, 0.0, -1.0 * (2.0 - zoom));
    vec3 rd = normalize(vec3(uv, 1.0));

    vec3 col = vec3(0.0);
    float marchDist = 0.0;

    for(int i=0; i<64; i++){
        vec3 p = ro + marchDist * rd;
        vec3 q = p;
        q *= 1.4;

        float segments = max(3.0, complexity);
        float angper = 6.28318 / segments;
        float angle = t + atan(q.y, q.x) * 2.0;

        float r = length(q.xy) - 0.7;

        // Twist rotation using helper
        float a_twist = (t + angle) * 0.5;
        mat2 twistMat = rot2d(a_twist);
        // Note: original used transposed matrix, keeping same behavior
        vec2 twisted = vec2(r, q.z) * mat2(sin(a_twist), cos(a_twist), -cos(a_twist), sin(a_twist));
        r = twisted.x;
        q.z = twisted.y;

        // Repetition limits
        float lim = 1.0;
        float c_z = 0.13 * ((1.1 + 0.6 * max(0.0, sin(t))) * 0.9);
        float round_z = floor(q.z/c_z + 0.5);
        q.z = q.z - c_z * clamp(round_z, -lim, lim);

        float c_r = 0.11 * ((1.1 + 0.6 * max(0.0, cos(1.57 + t))) * 0.9);
        float round_r = floor(r/c_r + 0.5);
        r = r - c_r * clamp(round_r, -lim, lim);

        angle = mod(angle + angper, angper) - angper/2.0;
        vec2 q_xy = vec2(angle, r);

        // Signed box distance using helper
        vec3 box_size = vec3((6.28318/segments)-0.22, 0.05, 0.06);
        float d = sdBox3(vec3(q_xy, q.z), box_size) - 0.01;

        if(d < 0.001) {
            float glow = 1.0 - float(i)/64.0;
            col = vec3(0.4, 0.8, 0.9) * glow;
            break;
        }

        if(marchDist > 10.0) break;
        marchDist += d * 0.6;
    }

    // Background Radial
    if(length(col) < 0.01) {
        float ang = sin(atan(rd.x, rd.y) * 5.0 + sin(t) * 0.5 + 0.5) * 0.5 + 0.5;
        vec3 bg = mix(vec3(0.4, 0.2, 0.68), vec3(0.0), length(uv) - 0.15);
        col = bg * ang;
    }

    return vec4(col, 1.0);
}
