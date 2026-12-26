// @label Spectrum Circle
// @category audio
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Thin bars around a circle, one for each band of the sound
// @help Connect to it the last port of an Audio node, "spectrum".
// @help Without a sound it is almost empty. If the bars are low, raise Gain in the Audio node.

uniform sampler2D spectrum;
uniform float radius;      // 0.2..1.5 = 0.75
uniform float barWidth;    // 0.01..0.15 = 0.04
uniform float sensitivity; // 0.05..0.5 = 0.15
uniform float colorSat;    // 0..1 = 0.3
uniform float numBars;     // 20..120 = 60

vec3 hsvToRgb(vec3 c) {
    vec3 ramp = clamp(abs(mod(c.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
    return c.z * mix(vec3(1.0), ramp, c.y);
}

float band(int index) {
    return texture(spectrum, vec2((float(index) + 0.5) / 128.0, 0.5)).r;
}

float line_sc(vec2 p, vec2 p0, vec2 p1, float width) {
    vec2 dir0 = p1 - p0;
    vec2 dir1 = p - p0;
    float h = clamp(dot(dir1, dir0) / dot(dir0, dir0), 0.0, 1.0);
    return length(dir1 - dir0 * h) - width * 0.5;
}

float drawline_sc(vec2 p, vec2 p0, vec2 p1, float width) {
    float d = line_sc(p, p0, p1, width);
    float w = fwidth(d);
    return 1.0 - smoothstep(-w, w, d);
}

vec4 render(vec2 st) {
    vec2 uv_sc = st * 2.0 - 1.0;
    float aspect_sc = resolution.x / resolution.y;
    uv_sc.x *= aspect_sc;

    vec3 col_sc = vec3(0.15);
    float cRad = radius;
    float PI_sc = 3.14159265;
    float res_sc = numBars;

    for (float i = PI_sc * 1.99; i > 0.0; i -= PI_sc / res_sc * 2.0) {
        float t = i / (PI_sc * 2.0);
        int bandIndex = int(t * 128.0);
        bandIndex = clamp(bandIndex, 0, 127);
        float amp = band(bandIndex);

        float r = pow(amp, 5.5) * sensitivity + 0.01;

        float x_sc = sin(i) * cRad;
        float y_sc = cos(i) * cRad;
        vec2 p0 = vec2(x_sc, y_sc);
        vec2 p1 = vec2(sin(i) * (cRad + r), cos(i) * (cRad + r));

        float lineAlpha = drawline_sc(uv_sc, p0, p1, barWidth);
        vec3 cCol = hsvToRgb(vec3(amp * 0.75, colorSat, 0.85));
        col_sc = mix(col_sc, cCol, lineAlpha);
    }

    return vec4(col_sc, 1.0);
}
