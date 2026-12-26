// @label Spectrum Circle
// @category audio
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description The spectrum as a ring which grows outwards, over a transparent background
// @help Connect to it the last port of an Audio node, "spectrum".
// @help Without a sound it is almost empty. If the bars are low, raise Gain in the Audio node.

uniform sampler2D spectrum;
uniform float radius;    // 0.05..0.5 = 0.3
uniform float barHeight; // 0.05..0.5 = 0.2
uniform float lineWidth; // 0.001..0.02 = 0.005
uniform int colorMode; // gradient | rainbow = gradient

float band(int index) {
    return texture(spectrum, vec2((float(index) + 0.5) / 128.0, 0.5)).r;
}

vec4 render(vec2 st) {
    int numBands = 128;
    vec2 uv = st - 0.5;
    float angle = atan(uv.y, uv.x);
    float dist = length(uv);

    float normAngle = (angle + 3.14159) / (2.0 * 3.14159);
    int bandIndex = int(floor(normAngle * float(numBands)));
    bandIndex = clamp(bandIndex, 0, numBands - 1);
    float amplitude = band(bandIndex);

    float innerR = radius;
    float outerR = radius + amplitude * barHeight;

    float line = smoothstep(lineWidth, 0.0, abs(dist - outerR));
    float fill = smoothstep(innerR, innerR + 0.01, dist) * smoothstep(outerR + lineWidth, outerR, dist) * 0.3;

    vec3 col;
    if (colorMode == 0) {
        col = mix(vec3(0.0, 0.8, 0.3), vec3(0.8, 0.2, 0.1), amplitude);
    } else {
        col = vec3(0.5 + 0.5 * sin(normAngle * 6.28 + time), 0.5 + 0.5 * sin(normAngle * 6.28 + time + 2.09), 0.5 + 0.5 * sin(normAngle * 6.28 + time + 4.18));
    }

    float alpha = max(line, fill);
    return vec4(col, alpha);
}
