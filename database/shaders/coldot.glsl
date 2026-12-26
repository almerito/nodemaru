// @label Color Dot
// @category mix
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Products of the channels of two images: bright where both are bright
// @help Connect two images. With Amount at 0 only the first one is left.

uniform sampler2D image;
uniform sampler2D second;
uniform float amount; // 0..1 = 1

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec4 color2 = texture(second, st);
    vec3 cc = vec3(dot(color.rgb, color2.rgb),
                   dot(color.rgb, color2.brg),
                   dot(color.rgb, color2.gbr));
    return vec4(amount * cc + (1.0 - amount) * color.rgb, color.a);
}
