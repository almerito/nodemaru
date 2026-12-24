// @label Trails
// @category filters
// @author Nodemaru
// @description Bright parts leave a trail

uniform sampler2D image;
uniform sampler2D previous;
uniform float length; // 0..5 = 1
uniform float zoom;   // -0.1..0.1 = 0

vec4 render(vec2 uv) {
    vec4 now = texture(image, uv);
    // As fast at any frame rate: the zoom is the one of a frame at 60 fps
    float scale = pow(1.0 - zoom, delta * 60.0);
    vec4 last = texture(previous, (uv - 0.5) * scale + 0.5);
    last *= pow(0.01, delta / max(length, 1e-3));
    return max(now, last);
}
