// @label Adjust
// @category color
// @author Nodemaru
// @description Hue, saturation, brightness and contrast
// @help Usually the last effect before the output. For a look which follows the music, connect a value to one of its parameters.

uniform sampler2D image;
uniform float hue;        // -1..1 = 0
uniform float saturation; // 0..3 = 1
uniform float brightness; // -1..1 = 0
uniform float contrast;   // 0..3 = 1
uniform bool invert;      // = false

vec4 render(vec2 uv) {
    vec4 c = texture(image, uv);
    float a = hue * 6.2831853;
    vec3 axis = vec3(0.57735);
    c.rgb = mix(axis * dot(axis, c.rgb), c.rgb, cos(a)) + cross(axis, c.rgb) * sin(a);
    c.rgb = mix(vec3(dot(c.rgb, vec3(0.2126, 0.7152, 0.0722))), c.rgb, saturation);
    c.rgb = (c.rgb - 0.5) * contrast + 0.5 + brightness;
    if (invert) c.rgb = 1.0 - c.rgb;
    return c;
}
