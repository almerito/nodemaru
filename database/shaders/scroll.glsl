// @label Scroll
// @category geometry
// @author Nodemaru
// @description Moves the image without end

uniform sampler2D image;
uniform vec2 offset;   // -1..1 = 0, 0
uniform float speedX;  // -2..2 = 0.1
uniform float speedY;  // -2..2 = 0

vec4 render(vec2 uv) {
    return texture(image, fract(uv - offset - vec2(speedX, speedY) * time));
}
