// @label Color Boost
// @category mix
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Same colors with full brightness, also in the dark parts

uniform sampler2D image;
uniform sampler2D second;
uniform float amount; // 0..1 = 1

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec4 color2 = texture(second, st);
    vec3 cc = cross(color.rgb, color2.rgb);
    cc = normalize(color.rgb);
    return vec4(amount * cc + (1.0 - amount) * color.rgb, color.a);
}
