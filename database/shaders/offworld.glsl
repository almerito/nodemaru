// @label Offworld
// @category scenes
// @author diatribes
// @url https://www.shadertoy.com/user/diatribes
// @description Flight in a cave covered with your image
// @help Connect an image or a video to "tex": it becomes the rock of the walls.

uniform sampler2D tex;
uniform float speed; // 0..3 = 1

// Helpers refactored for Hydra
// P (Path)
vec3 of_P(float z) {
    return vec3(cos(z * 0.4) * 2.0, cos(z * 0.3) * 2.0, z);
}

// Rot (2D Rotation)
mat2 of_rot(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, -s, s, c);
}

// smin
float of_smin(float a, float b, float k){
   float f = max(0.0, 1.0 - abs(b - a)/k);
   return min(a, b) - k*0.25*f*f;
}

// smax
float of_smax(float a, float b, float k){
   float f = max(0.0, 1.0 - abs(b - a)/k);
   return max(a, b) + k*0.25*f*f;
}

// Apollonian
float of_apollonian(vec3 p) {
    float s = 0.0;
    float w = 0.4;
    float l = 0.0;

    // scale
    p /= 4.0;

    for (int i=0; i < 8; i++) {
        p = sin(p);
        l = 3.0/dot(p,p);
        p *= l;
        w *= l;
    }

    return length(p)/w*4.0 - 0.0008;
}

// Tunnel
float of_tunnel(vec3 p, float r) {
    vec3 q = of_P(p.z);
    return r - min(length(p.xy - q.x + r*0.75),
               min(length(p.xy - q.xy),
                   length(p.xy - q.y + r*0.75)));
}

// Gyroid
float of_gyroid(vec3 p) {
    return dot(sin(p), cos(p+sin(p.zxy/4.0)*4.0));
}

// Map
float of_map(vec3 p) {
    return of_smin(of_tunnel(p, 3.25),
            of_smin(of_apollonian(p),
       of_smax(of_tunnel(p, 2.0),
            of_gyroid(p), 3.0), 0.8), 1.7);
}

// AO
float of_AO(vec3 pos, vec3 nor) {
    float sca = 2.0, occ = 0.0;
    for( int i=0; i<5; i++ ){
        float hr = 0.01 + float(i)*0.5/4.0;
        float dd = of_map(nor * hr + pos);
        occ += (hr - dd)*sca;
        sca *= 0.7;
    }
    return clamp( 1.0 - occ, 0.0, 1.0 );
}

// Tex3D
vec3 of_tex3D(sampler2D t, vec3 p, vec3 n){
    n = max(n*n - 0.2, 0.001);
    n /= dot(n, vec3(1.0));

    vec3 tx = texture(t, p.yz).xyz;
    vec3 ty = texture(t, p.zx).xyz;
    vec3 tz = texture(t, p.xy).xyz;

    return mat3(tx*tx, ty*ty, tz*tz)*n;
}

// Hash for dithering (replacing texelFetch of Blue Noise)
float of_hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

// Tanh approximation
vec3 of_tanh(vec3 x) {
    vec3 e2x = exp(2.0 * x);
    return (e2x - 1.0) / (e2x + 1.0);
}

vec4 render(vec2 st) {
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
    vec2 u = frag.xy;
    vec2 r = resolution.xy;
    float T = time * speed * 0.3; // speed applied to time

    // Dithering/Jitter replacing texture look up
    float d = 0.95 + 0.25 * of_hash(u);

    u = (u - r.xy*0.5)/r.y + vec2( sin(T*0.12)*0.5, sin(T*0.4)*0.5 );

    vec3 e = vec3(0.001, 0.0, 0.0);
    vec3 p = of_P(T);
    vec3 ro = p;
    vec3 Z = normalize(of_P(T+2.0) - p);
    vec3 X = normalize(vec3(Z.z, 0.0, -Z.x));

    vec3 Y = cross(X, Z);

    // rd construction
    // rd = vec3(rot(sin(T*.2)*.4)*u, 1) * mat3(-X, cross(X, Z), Z);
    // mat3 constructor in GLSL is column-major? Or construct from columns?
    // mat3(col1, col2, col3).
    // Original: mat3(-X, cross(X, Z), Z).

    vec3 rd_local = vec3(of_rot(sin(T*0.2)*0.4)*u, 1.0);
    vec3 rd = rd_local * mat3(-X, Y, Z);

    vec4 o = vec4(0.0);

    float s = 0.02;
    float i = 0.0;

    // Raymarch
    // for(; i++ < 128. && s > .0009 && d < 1e2; )
    for(int k=0; k<128; k++) {
        if (s <= 0.0009 || d >= 100.0) break;
        p = ro + rd * d * 0.4;
        s = of_map(p);
        d += s;
        i += 1.0;
    }

    // Normal
    // Let's rewrite normal calc clearly
    float mp = of_map(p);
    vec3 n = normalize(vec3(
        mp - of_map(p - vec3(0.001,0.0,0.0)),
        mp - of_map(p - vec3(0.0,0.001,0.0)),
        mp - of_map(p - vec3(0.0,0.0,0.001))
    ));

    // Texturing using tex3D with input 'tex'
    // Ensure tex is consumed
    vec3 texCol = of_tex3D(tex, p*0.5, n);
    o.rgb = texCol;

    // Lighting/Shading
    o.rgb += abs(dot(sin(o.rgb * 8.0), vec3(1.0)));
    o.rgb += abs(dot(sin(o.rgb * 4.0), vec3(2.0))); // vec3(2) -> vec3(2,2,2)

    o.rgb *= max(dot(n, normalize(ro-p)), 0.01);

    // AO
    o.rgb *= of_AO(p, n);

    // Tanh tone mapping and fog
    // o = tanh(o*7./max(d,16.)*exp(-d/8.));
    vec3 finalCol = o.rgb * 7.0 / max(d, 16.0) * exp(-d/8.0);
    finalCol = of_tanh(finalCol);

    return vec4(finalCol, 1.0);
}
