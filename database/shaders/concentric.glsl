// @label Concentric (Rings)
// @category patterns
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Still rings around a point

uniform float scale;   // 1..500 = 100
uniform float centerX; // 0..1 = 0.5
uniform float centerY; // 0..1 = 0.5

vec4 render(vec2 st) {
    float d = sin(scale*distance(st, vec2(centerX, centerY)));
    return vec4(d, d, d, 1);
}
