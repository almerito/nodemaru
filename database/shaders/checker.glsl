// @label Checker
// @category patterns
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Black and white checkerboard

uniform float repeats; // 1..50 = 10

vec4 render(vec2 st) {
    vec2 c = floor(repeats * (st - 0.5));
    float d = sign(mod(c.x + c.y, 2.0));
    return vec4(d, d, d, 1);
}
