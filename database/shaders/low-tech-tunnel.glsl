// @label Low Tech Tunnel
// @category scenes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Quiet blue fog with a slow light: a background

uniform float speed;  // 0..3 = 1
uniform float radius; // 0.5..5 = 2
uniform float detail; // 0..3 = 1

vec4 render(vec2 st) {
    vec2 uv = (st - 0.5) * vec2(resolution.x / resolution.y, 1.0);
    float t = time * speed;

    // Tunnel coordinates
    float angle = atan(uv.y, uv.x);
    float dist = length(uv);

    // Prevent division by zero
    dist = max(dist, 0.01);

    // Depth calculation
    float depth = radius / dist + t * 4.0;

    // Path oscillation
    vec2 pathOffset = vec2(
      cos(depth * 0.1) * 0.5,
      cos(depth * 0.12) * 0.5
    );

    // Adjust UV by path
    vec2 adjustedUV = uv - pathOffset * 0.3;
    float adjustedDist = length(adjustedUV);
    float adjustedAngle = atan(adjustedUV.y, adjustedUV.x);

    // Tunnel radius modulation
    float tunnelRadius = cos(depth * 0.6) * 0.3 + 1.2;

    // Add noise texture
    float noise1 = sin(angle * 6.0 + depth * 0.5) * cos(depth * 0.3);
    float noise2 = sin(angle * 12.0 + depth * 2.0 + t) * 0.5;

    // Tunnel walls
    float tunnel = tunnelRadius - adjustedDist + noise1 * 0.15 * detail + noise2 * 0.05 * detail;
    tunnel = smoothstep(0.0, 0.2, tunnel);

    // Orb (moving sphere)
    vec3 orbPos = vec3(
      pathOffset.x + sin(t),
      pathOffset.y + sin(t * 2.0),
      mod(depth + sin(t * 2.0), 8.0) - 4.0
    );
    float orbDist = length(vec3(uv, 0.0) - orbPos);
    float orb = smoothstep(0.3, 0.1, orbDist);

    // Combine
    vec3 col = vec3(0.0);
    col += tunnel * vec3(0.1, 0.2, 0.5);
    col += orb * vec3(10.0, 20.0, 50.0) * 0.01;

    // Depth fog
    col *= 1.0 - dist * 0.3;

    return vec4(col, 1.0);
}
