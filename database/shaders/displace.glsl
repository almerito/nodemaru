// @label Displace
// @category geometry
// @author Nodemaru
// @description Moves the pixels with the colors of another image

uniform sampler2D image;
uniform sampler2D map;
uniform float amount; // -1..1 = 0.1

vec4 render(vec2 uv) {
    vec2 shift = (texture(map, uv).rg - 0.5) * amount;
    return texture(image, uv + shift);
}
