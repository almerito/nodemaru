// @label Levels
// @category color
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Few steps for each color, always rounded down: a darker poster

uniform sampler2D image;
uniform float levels; // 1..10 = 3
uniform float amount; // 0..1 = 1

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec3 le = floor(color.rgb * levels) / levels;
    return vec4(amount * le + (1.0 - amount) * color.rgb, color.a);
}
