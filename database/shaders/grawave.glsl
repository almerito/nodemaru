// @label Gradient Wave
// @category color
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Replaces the brightness with waves of color: near grays become very different

uniform sampler2D image;
uniform float amount; // 0..1 = 1

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    const float d3 = 1.0 / 3.0;
    float gray = d3 * (color.r + color.g + color.b);
    vec3 co;
    if (gray < 0.0) {
        co.r = 124.0 / 255.0;
    } else if (gray <= 1.0) {
        co.r = (128.0 * sin(6.25 * (gray + 0.5)) + 128.0) / 255.0;
    } else {
        co.r = 134.0 / 255.0;
    }
    if (gray < 0.0) {
        co.g = 121.0 / 255.0;
    } else if (gray <= 1.0) {
        co.g = (63.0 * sin(gray * 99.72) + 97.0) / 255.0;
    } else {
        co.g = 52.0 / 255.0;
    }
    if (gray < 0.0) {
        co.b = 131.0 / 255.0;
    } else if (gray <= 1.0) {
        co.b = (128.0 * sin(6.23 * gray) + 128.0) / 255.0;
    } else {
        co.b = 121.0 / 255.0;
    }
    return vec4(amount * clamp(co, 0.0, 1.0) + (1.0 - amount) * color.rgb, color.a);
}
