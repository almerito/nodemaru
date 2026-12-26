// @label Traffic Grid
// @category scenes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Many colored dots which move on a grid

uniform float speed;   // 0..3 = 1
uniform float density; // 0.1..3 = 1
uniform float jitter;  // 0..1 = 0.8

vec3 hash23(vec2 p) {
  return fract(sin(vec3(
    dot(p, vec2(127.1, 311.7)),
    dot(p, vec2(269.5, 183.3)),
    dot(p, vec2(419.2, 371.9))
  )) * 43758.5453);
}

vec4 render(vec2 st) {
    vec2 uv = (st * 2.0 - 1.0) * vec2(resolution.x / resolution.y, 1.0);
    float t = time * speed;

    // Grid Setup
    float zoom = 8.0 * density;
    vec2 grid = uv * zoom;
    vec2 id = floor(grid);
    vec2 gv = fract(grid) - 0.5;

    vec3 col = vec3(0.0);

    // Iterate neighbors
    for(float y=-1.0; y<=1.0; y++) {
        for(float x=-1.0; x<=1.0; x++) {
            vec2 offs = vec2(x, y);
            vec2 nID = id + offs;

            // Random attributes using helper
            vec3 hash = hash23(nID);

            // Random Direction
            float moveType = floor(hash.x * 4.0);
            vec2 dir = vec2(0.0);
            if(moveType < 1.0) dir = vec2(-1, 0);
            else if(moveType < 2.0) dir = vec2(1, 0);
            else if(moveType < 3.0) dir = vec2(0, 1);
            else dir = vec2(0, -1);

            // Movement
            float t_offset = hash.y * 10.0;
            float t_move = t + t_offset;
            float smooth_t = smoothstep(0.1, 0.9, fract(t_move));
            vec2 pos = offs + dir * smooth_t * jitter;

            // Draw
            if(hash.z > 0.2) {
                float d = length(gv - pos);
                float r = 0.35;
                vec3 c = 0.5 + 0.5 * cos(vec3(0,2,4) + moveType + t*0.5);
                float circle = smoothstep(r, r-0.05, d);
                col += circle * c;
            }
        }
    }

    return vec4(col, 1.0);
}
