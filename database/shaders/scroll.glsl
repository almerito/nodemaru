// @label Scroll
// @category geometry
// @author Nodemaru
// @description Moves the image without end
// @help The image comes back from the other side. With an LFO on Offset it follows the beat, with both speeds at 0.

uniform sampler2D image;
uniform vec2 offset;   // -1..1 = 0, 0
uniform float speedX;  // -2..2 = 0.1
uniform float speedY;  // -2..2 = 0

vec4 render(vec2 uv) {
    return texture(image, fract(uv - offset - vec2(speedX, speedY) * time));
}
