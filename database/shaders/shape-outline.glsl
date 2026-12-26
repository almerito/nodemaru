// @label Shape Outline
// @category shapes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Border of a polygon, over black

uniform float sides;     // 3..20 = 3
uniform float radius;    // 0..1 = 0.3
uniform float width;     // 0..1 = 0.02
uniform float smoothing; // 0..1 = 0.01

vec4 render(vec2 _st) {
    // Stessa logica di shape nativo
    vec2 st = _st * 2.0 - 1.0;
    float a = atan(st.x, st.y) + 3.1416;
    float r = (2.0 * 3.1416) / sides;
    float d = cos(floor(0.5 + a / r) * r - a) * length(st);

    // Outer shape (filled)
    float outer = 1.0 - smoothstep(radius, radius + smoothing + 0.0000001, d);
    // Inner shape (hole)
    float inner = 1.0 - smoothstep(radius - width, radius - width + smoothing + 0.0000001, d);
    // Outline = outer - inner
    float outline = outer - inner;

    // Return like shape does: color in RGB, alpha=1
    return vec4(vec3(outline), 1.0);
}
