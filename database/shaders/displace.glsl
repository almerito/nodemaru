// @label Displace
// @category geometry
// @author Nodemaru
// @description Moves the pixels with the colors of another image
// @help Connect the image to move to "image" and the one which moves it to "map". Noise gives water or smoke.
// @help For the beat, connect the bass of an Audio node to Amount.

uniform sampler2D image;
uniform sampler2D map;
uniform float amount; // -1..1 = 0.1; Gray does not move, the other colors do

vec4 render(vec2 uv) {
    vec2 shift = (texture(map, uv).rg - 0.5) * amount;
    return texture(image, uv + shift);
}
