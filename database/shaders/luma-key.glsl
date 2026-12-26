// @label Luma Key
// @category color
// @author Nodemaru
// @description Makes the dark (or bright) parts transparent
// @help Raise Threshold until the background disappears, then Softness for a softer edge.
// @help Put it over another image with Layers.

uniform sampler2D image;
uniform float threshold; // 0..1 = 0.4
uniform float softness;  // 0..1 = 0.1
uniform int remove;      // dark | bright = dark

vec4 render(vec2 uv) {
    vec4 c = texture(image, uv);
    float level = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
    float key = smoothstep(threshold - softness * 0.5 - 1e-3, threshold + softness * 0.5 + 1e-3, level);
    return vec4(c.rgb, c.a * (remove == 0 ? key : 1.0 - key));
}
