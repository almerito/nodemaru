// @label Color Boost
// @category color
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Same colors with full brightness, also in the dark parts

uniform sampler2D image;
uniform float amount; // 0..1 = 1

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    // Black has no color to boost
    vec3 cc = color.rgb / max(length(color.rgb), 1e-4);
    return vec4(amount * cc + (1.0 - amount) * color.rgb, color.a);
}
