// @label Spectrum Wave
// @category audio
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description A glowing horizon which rises with the sound, low notes in the middle
// @help Connect to it the last port of an Audio node, "spectrum".
// @help Without a sound it is almost empty. If the bars are low, raise Gain in the Audio node.

uniform sampler2D spectrum;
uniform float lineThickness; // 0.001..0.05 = 0.01
uniform float colorSpread;   // 1..10 = 3
uniform float waveIntensity; // 5..100 = 30
uniform float wavePower;     // 1..20 = 10

float band(int index) {
    return texture(spectrum, vec2((float(index) + 0.5) / 128.0, 0.5)).r;
}

float bump_sw(float x) {
    return abs(x) > 1.0 ? 0.0 : 1.0 - x * x;
}

vec4 render(vec2 st) {
    vec2 uv_sw = st;

    float c = colorSpread;
    vec3 color = vec3(1.0);
    color.x = bump_sw(c * (uv_sw.x - 0.75));
    color.y = bump_sw(c * (uv_sw.x - 0.5));
    color.z = bump_sw(c * (uv_sw.x - 0.25));

    float line = abs(lineThickness / abs(0.5 - uv_sw.y));
    uv_sw.y = abs(uv_sw.y - 0.5);

    int bandIndex = int(abs(0.5 - uv_sw.x) * 128.0);
    bandIndex = clamp(bandIndex, 0, 127);
    float soundWave = band(bandIndex);

    color *= line * (1.0 - 2.0 * abs(0.5 - uv_sw.x) + pow(soundWave, wavePower) * waveIntensity);

    return vec4(color, 1.0);
}
