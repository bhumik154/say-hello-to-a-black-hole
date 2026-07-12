#version 330
out vec4 fragColor;
in vec2 v_uv;
uniform vec2 u_resolution;
uniform float u_time;
uniform sampler2D u_galaxy;
uniform float u_camera_tilt_deg;

const float PI = 3.14159265359;
const float rs = 0.16;

vec3 backgroundColor(vec2 uv) {
    vec2 sampleUV = vec2(uv.x * 0.5 + 0.5, uv.y * 0.5 + 0.5);
    vec3 sky = texture(u_galaxy, sampleUV).rgb;
    float shimmer = 0.02 * sin(u_time * 0.25 + sampleUV.x * 5.0 + sampleUV.y * 2.0);
    return sky * (0.85 + shimmer) + vec3(0.01, 0.01, 0.02) * 0.15;
}

float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; ++i) {
        s += a * noise(p);
        p *= 2.03;
        a *= 0.5;
    }
    return s;
}

vec3 tempColor(float t) {
    vec3 c = vec3(0.90, 0.16, 0.04);
    c = mix(c, vec3(1.0, 0.48, 0.15), smoothstep(0.0, 0.35, t));
    c = mix(c, vec3(1.0, 0.85, 0.48), smoothstep(0.35, 0.62, t));
    c = mix(c, vec3(1.0, 1.0, 0.98), smoothstep(0.62, 0.85, t));
    c = mix(c, vec3(0.70, 0.80, 1.0), smoothstep(0.85, 1.0, t));
    return c;
}

vec3 traceRay(vec2 uv) {
    float tilt = radians(u_camera_tilt_deg);
    vec2 screen = uv;
    screen.y += screen.x * tan(tilt) * 0.18;
    vec2 ray = screen * 2.0;
    float impact = length(ray);
    float b = impact;

    const int steps = 96;
    float stepScale = 0.012;
    float minR = 0.02;

    for (int i = 0; i < steps; ++i) {
        float r = length(ray);
        if (r < minR) {
            break;
        }
        float correction = (1.0 - rs / max(r, 0.001)) / max(r * r, 0.001);
        vec2 grad = normalize(ray);
        vec2 deflect = vec2(-grad.y, grad.x) * (b * correction * 0.035);
        ray += deflect * stepScale;
        ray += normalize(ray) * stepScale * 0.2;
        if (length(ray) < rs * 0.9) {
            break;
        }
    }

    vec3 col = backgroundColor(uv);
    float r = length(ray);
    if (r < rs * 1.15) {
        col = mix(vec3(0.0), col, 0.1);
    }
    if (r < rs * 0.9) {
        col = vec3(0.0, 0.0, 0.0);
    }
    float edge = 1.0 - smoothstep(rs * 0.85, rs * 1.3, r);
    col += vec3(0.38, 0.24, 0.12) * edge * 0.35;

    float diskInner = 0.16;
    float diskOuter = 0.38;
    vec2 plane = screen;
    float rr = length(plane);
    float diskMask = smoothstep(diskInner * 0.95, diskInner * 1.05, rr) * (1.0 - smoothstep(diskOuter * 0.90, diskOuter * 1.05, rr));
    if (diskMask > 0.0) {
        float ang = atan(plane.y, plane.x);
        float swirl = ang * 3.0 + rr * 5.5 - u_time * 0.65;
        float turb = fbm(vec2(swirl, rr * 7.0));
        float lanes = 0.55 + 0.45 * turb;
        float temp = pow(diskInner / max(rr, diskInner * 0.55), 0.75);
        vec3 diskColor = tempColor(clamp(temp, 0.0, 1.0));
        float beam = 1.0 + 0.25 * clamp(cos(ang + u_time * 0.25), 0.0, 1.0);
        float edgeIn = smoothstep(diskInner * 0.92, diskInner * 1.10, rr);
        float edgeOut = 1.0 - smoothstep(diskOuter * 0.88, diskOuter, rr);
        float alpha = diskMask * lanes * edgeIn * edgeOut * (0.5 + 0.5 * beam);
        col += diskColor * alpha * 1.15;
    }

    // Relativistic jets: two helical corkscrew beams along the polar axis
    // (screen-space up/down), starting just outside the disk's outer edge.
    // A slow time-based rotation uniform drives the precession; twist
    // frequency is high (tight corkscrew) near the hole and relaxes to a
    // low frequency with wide angular excursion further out.
    float jetAng = atan(plane.y, plane.x);
    float jetInner = diskOuter * 1.05;
    float jetOuter = 1.3;
    if (rr > jetInner && rr < jetOuter) {
        float jetT = clamp((rr - jetInner) / (jetOuter - jetInner), 0.0, 1.0);
        float twistFreq = mix(14.0, 3.0, jetT);
        float twistAmp = mix(0.05, 0.55, jetT);
        float precess = u_time * 0.18;
        float helix = sin(rr * twistFreq + precess) * twistAmp;
        float halfWidth = mix(0.10, 0.22, jetT);

        for (int side = 0; side < 2; ++side) {
            float axis = side == 0 ? 1.5707963 : -1.5707963;
            float center = axis + helix * sign(axis);
            float angDiff = mod(jetAng - center + PI, 2.0 * PI) - PI;
            float beamMask = smoothstep(halfWidth, halfWidth * 0.25, abs(angDiff));
            if (beamMask > 0.0) {
                float flow = fbm(vec2(jetAng * 4.0, rr * 6.0 - u_time * 1.4));
                float taper = 1.0 - jetT;
                float flicker = 0.85 + 0.15 * sin(u_time * 5.0 + rr * 9.0);
                vec3 jetColor = mix(vec3(0.55, 0.72, 1.0), vec3(0.92, 0.96, 1.0), taper);
                float jalpha = beamMask * (0.35 + 0.65 * taper) * (0.6 + 0.4 * flow) * flicker;
                col += jetColor * jalpha * 0.9;
            }
        }
    }

    return col;
}

void main() {
    vec2 uv = (gl_FragCoord.xy / u_resolution.xy) * 2.0 - 1.0;
    vec2 centered = uv;
    vec3 col = traceRay(centered);
    fragColor = vec4(col, 1.0);
}
