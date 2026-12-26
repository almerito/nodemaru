// @label Threshold
// @category color
// @author Nodemaru
// @description Light parts stay, dark parts become transparent
// @help Put it over another image with Layers, or before Trails to keep only the brightest parts.

uniform sampler2D image;
uniform float level;    // 0..1 = 0.5
uniform float softness; // 0..1 = 0.05

vec4 render(vec2 uv) {
    vec4 c = texture(image, uv);
    float light = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
    c.a *= smoothstep(level - softness - 1e-3, level + softness, light);
    return c;
}
