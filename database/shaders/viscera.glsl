// @label Viscera
// @category scenes
// @author hdrp0720
// @url https://www.shadertoy.com/user/hdrp0720
// @description Organic lumps, shiny and orange, which move

uniform float speed; // 0..3 = 1

mat2 vc_rotate(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, -s, s, c);
}

float vc_map(vec2 u, float t) {
    vec2 n = vec2(0.0);
    vec2 q = vec2(0.0);
    float d = dot(u, u);
    float s = 9.0;
    float o = 0.0;
    float j = 0.0;
    mat2 m = vc_rotate(5.0);

    for (int i = 0; i < 16; i++) {
        j += 1.0;
        u = m * u;
        n = m * n;
        q = u * s + t * 4.0 + sin(t * 4.0 - d * 6.0) * 0.8 + j + n;
        o += dot(cos(q) / s, vec2(2.0));
        n -= sin(q);
        s *= 1.2;
    }

    return o;
}

vec4 render(vec2 st) {
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
    vec2 uv = (frag.xy - 0.5 * resolution.xy) / resolution.y;
    float t = time * speed;

    float h = vc_map(uv, t);

    vec2 e = vec2(2.0 / resolution.y, 0.0);
    float hx = vc_map(uv + e.xy, t);
    float hy = vc_map(uv + e.yx, t);

    vec3 normal = normalize(vec3(h - hx, h - hy, 0.05));

    vec3 lightPos = normalize(vec3(0.5, 0.5, 1.0));
    vec3 viewPos = vec3(0.0, 0.0, 1.0);

    float diff = max(dot(normal, lightPos), 0.0);

    vec3 reflectDir = reflect(-lightPos, normal);
    float spec = pow(max(dot(viewPos, reflectDir), 0.0), 32.0);

    float val = max(0.0, h * 1.2);
    vec3 redish = vec3(val * 1.6, val * val * 0.9, val * val * val * 0.3);

    vec3 col = redish * (0.5 + 0.5 * diff) + vec3(1.0, 0.8, 0.6) * spec * 0.8;

    return vec4(col, 1.0);
}
