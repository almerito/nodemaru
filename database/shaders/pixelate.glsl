// @label Pixelate
// @category geometry
// @author Nodemaru
// @description Big pixels

uniform sampler2D image;
uniform float size; // 2..200 = 40

vec4 render(vec2 uv) {
    vec2 count = max(vec2(size * aspect, size), 1.0);
    return texture(image, (floor(uv * count) + 0.5) / count);
}
