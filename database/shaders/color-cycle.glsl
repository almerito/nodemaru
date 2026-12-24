// @label Color Cycle
// @category color
// @author Nodemaru
// @description Turns the brightness into moving colors

uniform sampler2D image;
uniform float cycles; // 0..10 = 1
uniform float speed;  // -3..3 = 0.2
uniform vec3 phase;   // 0..1 = 0, 0.33, 0.67
uniform float amount; // 0..1 = 1

vec4 render(vec2 uv) {
    vec4 c = texture(image, uv);
    float level = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 wave = 0.5 + 0.5 * cos(6.2831853 * (level * cycles - time * speed + phase));
    return vec4(mix(c.rgb, wave, amount), c.a);
}
