// @label Dot Wave
// @category patterns
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Grid of dots which grow one after the other, like a wave from the center
// @help It moves by itself. To follow the music set Speed to 0 and connect to Phase an LFO with the shape "saw", in beats.
// @help With a higher Delay the waves are closer to each other. At 0 all the dots do the same thing.
// @help The background is transparent: put something under it with Layers.

uniform float speed;    // 0..2 = 0.4; Waves per second. Set it to 0 when a cable moves the phase.
uniform float phase;    // 0..1 = 0; Point of the loop: 1 is equal to 0
uniform float delay;    // 0..3 = 1; How late the far dots are
uniform int columns;    // 1..64 = 16
uniform int rows;       // 1..36 = 9
uniform float smallest; // 0..0.7 = 0.07; Radius at rest
uniform float largest;  // 0..0.7 = 0.47; Radius at the top of the wave. Over 0.5 the dots are cut.
uniform vec2 center;    // 0..1 = 0.5, 0.5; Where the wave starts
uniform vec3 low;       // = #6b5cf2
uniform vec3 high;      // = #ff6b57
uniform vec3 peak;      // = #ffcc5c

vec4 render(vec2 uv) {
    vec2 grid = vec2(max(columns, 1), max(rows, 1));
    vec2 cell = floor(uv * grid) + 0.5;
    vec2 p = (fract(uv * grid) - 0.5) * vec2(aspect * grid.y / grid.x, 1.0);
    // Every dot does the same thing, a little later than the one before
    float late = length(cell - grid * center) / grid.y;
    float wave = 0.5 - 0.5 * cos(6.2831853 * (phase + time * speed - late * delay));
    float radius = mix(smallest, largest, wave * wave);
    float mask = 1.0 - smoothstep(radius - 0.02, radius + 0.02, length(p));
    vec3 color = mix(low, high, wave);
    color = mix(color, peak, smoothstep(0.75, 1.0, wave));
    return vec4(color, mask);
}
