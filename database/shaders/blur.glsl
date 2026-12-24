// @label Blur
// @category filters
// @author Nodemaru
// @description Soft blur

uniform sampler2D image;
uniform float radius; // 0..60 = 10

vec4 render(vec2 uv) {
    vec4 sum = vec4(0.0);
    float total = 0.0;
    vec2 pixel = radius * vec2(1.0 / aspect, 1.0) / 1080.0;
    for (int i = 0; i < 32; i++) {
        float r = sqrt((float(i) + 0.5) / 32.0);
        float a = float(i) * 2.3999632;
        vec4 c = texture(image, uv + r * vec2(cos(a), sin(a)) * pixel);
        float weight = 1.0 - r * 0.6;
        sum += vec4(c.rgb * c.a, c.a) * weight;
        total += weight;
    }
    return sum.a > 0.0 ? vec4(sum.rgb / sum.a, sum.a / total) : vec4(0.0);
}
