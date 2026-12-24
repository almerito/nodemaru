// @label Spiral
// @category shapes
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/

uniform float a;         // 0..10 = 1
uniform float b;         // 0..20 = 5
uniform float thickness; // 0.01..1 = 0.1

vec4 render(vec2 st) {
    vec2 center = st - vec2(0.5);
    float thick = clamp(thickness, 0.0, 1.0);
    float phi = atan(center.y, center.x) / 6.283185307179586 + 0.5;
    float r = length(center);
    float where = mod(a* phi - b *r, 1.0);
    const float epsilon = 0.00001;
    float d = smoothstep(epsilon, epsilon, where)
            - smoothstep(thick-epsilon, thick+epsilon, where);
    return vec4(d, d, d, 1);
}
