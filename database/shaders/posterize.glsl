// @label Posterize
// @category color
// @author Nodemaru
// @description Fewer colors

uniform sampler2D image;
uniform int levels;   // 2..16 = 4
uniform float gamma;  // 0.2..3 = 1

vec4 render(vec2 uv) {
    vec4 c = texture(image, uv);
    vec3 curved = pow(clamp(c.rgb, 0.0, 1.0), vec3(gamma));
    float steps = float(max(levels, 2));
    vec3 stepped = min(floor(curved * steps), steps - 1.0) / (steps - 1.0);
    return vec4(pow(stepped, vec3(1.0 / max(gamma, 1e-3))), c.a);
}
