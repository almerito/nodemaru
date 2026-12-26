// @label Color Cross
// @category mix
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Cross product of the colors of two images: black where they are alike
// @help Connect two images with different colors. With two gray images it is black.
// @help With Amount at 0 only the first one is left.

uniform sampler2D image;
uniform sampler2D second;
uniform float amount; // 0..1 = 1

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec4 color2 = texture(second, st);
    vec3 cc = cross(color.rgb, color2.rgb);
    return vec4(amount * cc + (1.0 - amount) * color.rgb, color.a);
}
