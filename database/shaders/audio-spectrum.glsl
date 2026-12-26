// @label Spectrum
// @category audio
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Vertical bars, low notes on the left
// @help Connect to it the last port of an Audio node, "spectrum".
// @help Without a sound it is almost empty. If the bars are low, raise Gain in the Audio node.

uniform sampler2D spectrum;
uniform float barWidth;  // 0.1..1 = 0.8
uniform float glow;      // 0..2 = 0.5
uniform int colorMode; // gradient | rainbow = gradient

float band(int index) {
    return texture(spectrum, vec2((float(index) + 0.5) / 128.0, 0.5)).r;
}

vec4 render(vec2 st) {
    int numBands = 128;
    int bandIndex = int(floor(st.x * float(numBands)));
    bandIndex = clamp(bandIndex, 0, numBands - 1);
    float amplitude = band(bandIndex);

    float barPos = fract(st.x * float(numBands));
    float barMask = smoothstep(0.0, 0.05, barPos) * smoothstep(1.0, 1.0 - barWidth * 0.5, barPos);

    float y = 1.0 - st.y; // From the bottom
    float barHeight = step(1.0 - amplitude, y);
    float glowEffect = exp(-abs(y - (1.0 - amplitude)) * 10.0 / glow) * glow;

    vec3 col;
    if (colorMode == 0) {
        col = mix(vec3(0.1, 0.4, 1.0), vec3(1.0, 0.2, 0.4), st.x);
    } else {
        col = vec3(0.5 + 0.5 * sin(st.x * 6.28 + time), 0.5 + 0.5 * sin(st.x * 6.28 + time + 2.09), 0.5 + 0.5 * sin(st.x * 6.28 + time + 4.18));
    }

    float finalBar = barMask * (barHeight + glowEffect);
    return vec4(col * finalBar, 1.0);
}
