// @label Spectrum Tunnel
// @category audio
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description A tunnel made of music: each moment is a ring
// @help Connect to it the port "history" of an Audio node: it has the last four seconds of the sound.
// @help With Direction at "closer" the sound is born in the center and comes to you, with "away" it starts from the borders.
// @help Folds at 1 gives a tunnel without repetitions. A slow LFO on Twist bends it.

uniform sampler2D history;
uniform int direction;   // closer | away = closer
uniform float seconds;   // 0.5..4 = 2.5; Length of the tunnel: less is faster
uniform int folds;       // 1..16 = 5; How many times the spectrum goes around
uniform float twist;     // -2..2 = 0.4
uniform float rotation;  // 0..360 = 0
uniform float boost;     // 0.2..4 = 1; For weak sounds
uniform float contrast;  // 0.5..5 = 1.8
uniform vec3 low;        // = #2a3cff
uniform vec3 high;       // = #ff3d8b
uniform vec3 peak;       // = #fff0b8

float level(float x, float age) {
    return clamp(texture(history, (vec2(x * 127.0, age / 4.0 * 255.0) + 0.5) / vec2(128.0, 256.0)).r * boost, 0.0, 1.0);
}

vec4 render(vec2 uv) {
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
    float r = length(p);
    // Same speed at each depth: 0 is the end of the tunnel, 1 the corner of the screen
    float depth = log(max(r, 1e-4) / 0.03) / log(0.5 * length(vec2(aspect, 1.0)) / 0.03);
    float a = (atan(p.y, p.x) + radians(rotation)) / 6.2831853 + depth * twist * 0.5;
    // Forwards and backwards, so that there is no cut
    float x = abs(fract(a * float(max(folds, 1))) * 2.0 - 1.0);
    float l = pow(level(x, clamp(direction == 0 ? depth : 1.0 - depth, 0.0, 1.0) * seconds), contrast);
    vec3 color = l < 0.5 ? mix(low, high, l * 2.0) : mix(high, peak, l * 2.0 - 1.0);
    return vec4(color, smoothstep(0.0, 0.35, l) * smoothstep(0.0, 0.12, depth));
}
