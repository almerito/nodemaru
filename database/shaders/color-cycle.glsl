// @label Color Cycle
// @category color
// @author Nodemaru
// @description Turns the brightness into moving colors
// @help Start from a gray image, like Noise or U-Sine: each gray becomes a color.
// @help Phase moves the three channels: change it to choose the colors.

uniform sampler2D image;
uniform float cycles; // 0..10 = 1; How many times the colors start again from black to white
uniform float speed;  // -3..3 = 0.2
uniform vec3 phase;   // 0..1 = 0, 0.33, 0.67; Moves red, green and blue
uniform float amount; // 0..1 = 1

vec4 render(vec2 uv) {
    vec4 c = texture(image, uv);
    float level = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 wave = 0.5 + 0.5 * cos(6.2831853 * (level * cycles - time * speed + phase));
    return vec4(mix(c.rgb, wave, amount), c.a);
}
