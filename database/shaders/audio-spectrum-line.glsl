// @label Spectrum Line
// @category audio
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description The spectrum as a line, with a soft fill under it
// @help Connect to it the last port of an Audio node, "spectrum".
// @help Without a sound it is almost empty. If the bars are low, raise Gain in the Audio node.

uniform sampler2D spectrum;
uniform float lineWidth;  // 0.001..0.1 = 0.003
uniform float fillAmount; // 0..1 = 0.2
uniform int colorMode;  // gradient | rainbow = gradient

float band(int index) {
    return texture(spectrum, vec2((float(index) + 0.5) / 128.0, 0.5)).r;
}

vec4 render(vec2 st) {
    int numBands = 128;
    float bandWidth = 1.0 / float(numBands);
    float xPos = st.x * float(numBands);
    int bandIndex = int(floor(xPos));
    bandIndex = clamp(bandIndex, 0, numBands - 2);

    float amp1 = band(bandIndex);
    float amp2 = band(bandIndex + 1);
    float t = fract(xPos);
    float amplitude = mix(amp1, amp2, t);

    float y = 1.0 - st.y; // From the bottom
    float lineY = 1.0 - amplitude;

    float x1 = float(bandIndex) / float(numBands);
    float x2 = float(bandIndex + 1) / float(numBands);
    float y1 = 1.0 - amp1;
    float y2 = 1.0 - amp2;

    vec2 p = vec2(st.x, 1.0 - st.y);
    vec2 a = vec2(x1, y1);
    vec2 b = vec2(x2, y2);
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    float dist = length(pa - ba * h);

    float line = smoothstep(lineWidth, 0.0, dist);
    float fill = smoothstep(lineY - lineWidth * 2.0, lineY, y) * fillAmount;

    vec3 col;
    if (colorMode == 0) {
        col = mix(vec3(0.0, 0.8, 0.3), vec3(0.8, 0.2, 0.1), amplitude);
    } else {
        col = vec3(0.5 + 0.5 * sin(st.x * 6.28 + time), 0.5 + 0.5 * sin(st.x * 6.28 + time + 2.09), 0.5 + 0.5 * sin(st.x * 6.28 + time + 4.18));
    }

    float alpha = max(line, fill);
    return vec4(col, alpha);
}
