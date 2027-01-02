"""Independent high-precision reference for the physics in src/physics.

Nothing here is copied from the TypeScript. Where the app integrates a light
path step by step, this file evaluates the exact integral. Where the app uses a
closed formula for a frequency shift, this file contracts four-vectors with the
Schwarzschild metric. Agreement therefore means something.

Units: lengths in Schwarzschild radii (r_s = 1), c = 1, unless a name says SI.

    python validation/reference.py           write fixtures.json
    python validation/reference.py --check   fail if fixtures.json is out of date
"""

import json
import sys
from pathlib import Path

from mpmath import acos, asin, cos, findroot, mp, mpf, pi, quad, sin, sqrt

mp.dps = 30
OUT = Path(__file__).with_name("fixtures.json")

# CODATA 2018, SI. c and k_B are exact by definition.
HBAR = mpf("1.054571817e-34")
C = mpf("299792458")
G = mpf("6.67430e-11")
K_B = mpf("1.380649e-23")


def f(r):
    return 1 - 1 / mpf(r)


def critical_impact():
    """Minimum of r / sqrt(f) outside the horizon, found numerically."""
    r = findroot(lambda x: mp.diff(lambda y: y / sqrt(f(y)), x), mpf("1.4"))
    return r, r / sqrt(f(r))


def turning_point(b):
    """Largest root of b^2 f(r) = r^2, i.e. r^3 - b^2 r + b^2 = 0 (trig form)."""
    b = mpf(b)
    return 2 * b / sqrt(3) * cos(acos(-3 * sqrt(3) / (2 * b)) / 3)


def swept_angle(b, r_from):
    """Angle swept by a light ray from its turning point out to radius r_from."""
    b, u0 = mpf(b), 1 / turning_point(b)
    u1 = 0 if r_from is None else 1 / mpf(r_from)
    top = sqrt(1 - u1 / u0)
    # u = u0 (1 - s^2). The cubic is divided by (u0 - u) analytically, so the
    # integrand has no singularity at the turning point.
    def integrand(s):
        u = u0 * (1 - s * s)
        return 2 * sqrt(u0) / sqrt((u0 + u) - (u0 * u0 + u0 * u + u * u))
    return quad(integrand, [0, top / 2, top])


def deflection(b):
    """Total bending of a ray that comes from and returns to infinity."""
    return 2 * swept_angle(b, None) - pi


def escape_angle(r_cam, view_angle):
    """Where a camera ray ends up.

    view_angle is measured by a static camera, from the direction of the hole.
    Returns the polar angle about the hole between the camera and the point at
    infinity the ray reaches.
    """
    b = mpf(r_cam) * sin(mpf(view_angle)) / sqrt(f(r_cam))
    return b, swept_angle(b, r_cam) + swept_angle(b, None)


def dot(r, a, b):
    """Metric product of (t, r, phi) vectors in the equatorial plane."""
    return -f(r) * a[0] * b[0] + a[1] * b[1] / f(r) + mpf(r) ** 2 * a[2] * b[2]


def raise_index(r, p):
    return (-p[0] / f(r), p[1] * f(r), p[2] / mpf(r) ** 2)


def static_observer(r):
    return (1 / sqrt(f(r)), mpf(0), mpf(0))


def frequency_ratio(r_em, u_em, p_em, r_obs, p_obs):
    """observed / emitted frequency: (p.u)_obs / (p.u)_em."""
    return dot(r_obs, static_observer(r_obs), raise_index(r_obs, p_obs)) / dot(
        r_em, u_em, raise_index(r_em, p_em)
    )


def disk_shift(r, b_z, r_cam):
    """Gas on a circular orbit, photon with angular momentum b_z along the spin."""
    omega = sqrt(1 / (2 * mpf(r) ** 3))
    norm = 1 / sqrt(f(r) - (omega * r) ** 2)
    gas = (norm, mpf(0), omega * norm)
    # p_r does not enter: both the gas and the camera have no radial velocity.
    photon = (mpf(-1), mpf(0), mpf(b_z))
    return frequency_ratio(r, gas, photon, r_cam, (mpf(-1), mpf(0), mpf(0)))


def infall_shift(r, r0, r_cam):
    """Source dropped from rest at r0, signalling straight outwards."""
    energy = sqrt(f(r0))
    source = (energy / f(r), -sqrt(energy**2 - f(r)), mpf(0))
    return frequency_ratio(
        r, source, (mpf(-1), 1 / f(r), mpf(0)), r_cam, (mpf(-1), 1 / f(r_cam), mpf(0))
    )


def hawking(mass):
    """Temperature, power and lifetime from the horizon area, in SI units."""
    mass = mpf(mass)
    r_s = 2 * G * mass / C**2
    temperature = HBAR * C**3 / (8 * pi * G * mass * K_B)
    sigma = pi**2 * K_B**4 / (60 * HBAR**3 * C**2)
    def power(m):
        t = HBAR * C**3 / (8 * pi * G * m * K_B)
        return sigma * 4 * pi * (2 * G * m / C**2) ** 2 * t**4
    lifetime = quad(lambda m: C**2 / power(m) if m else mpf(0), [0, mass])
    return {"massKg": mass, "radiusM": r_s, "temperatureK": temperature,
            "powerW": power(mass), "lossKgPerS": power(mass) / C**2, "lifetimeS": lifetime}


def build():
    r_photon, b_crit = critical_impact()
    rays = []
    for r_cam in ("21.6", "12.5", "60"):
        for degrees in ("8", "10", "15", "25", "40"):
            angle = mpf(degrees) * pi / 180
            b = mpf(r_cam) * sin(angle) / sqrt(f(r_cam))
            if b > b_crit * mpf("1.02"):
                b, phi = escape_angle(r_cam, angle)
                rays.append({"rCam": mpf(r_cam), "viewAngle": angle, "impact": b, "escapeAngle": phi})
    return {
        "units": "r_s = c = 1 unless the key names an SI unit",
        "photonSphere": r_photon,
        "criticalImpact": b_crit,
        "shadowAngle": [
            {"rCam": mpf(r), "angle": asin(b_crit * sqrt(f(r)) / mpf(r))}
            for r in ("12.5", "21.6", "60")
        ],
        "deflection": [
            {"impact": mpf(b), "angle": deflection(b)}
            for b in ("2.7", "3", "4", "6", "10", "50")
        ],
        "rays": rays,
        "diskShift": [
            {"r": mpf(r), "bz": mpf(b), "rCam": mpf("21.6"), "g": disk_shift(mpf(r), mpf(b), mpf("21.6"))}
            for r in ("3", "5", "11.25")
            # |b| cannot exceed r / sqrt(f), which is 3.67 at r = 3
            for b in ("-3.5", "-2", "0", "2", "3.5")
        ],
        "infallShift": [
            {"r": mpf(r), "r0": mpf(r0), "rCam": mpf("21.6"), "g": infall_shift(mpf(r), mpf(r0), mpf("21.6"))}
            for r0 in ("10", "5")
            for r in ("4.9", "3", "1.5", "1.1", "1.001")
        ],
        "hawking": [hawking(m) for m in ("2e5", "8e5", "2.4e6", "1.98841e31")],
    }


def plain(value):
    if isinstance(value, mpf):
        return float(mp.nstr(value, 17))
    if isinstance(value, dict):
        return {k: plain(v) for k, v in value.items()}
    if isinstance(value, list):
        return [plain(v) for v in value]
    return value


def same(a, b):
    if isinstance(a, dict):
        return isinstance(b, dict) and a.keys() == b.keys() and all(same(a[k], b[k]) for k in a)
    if isinstance(a, list):
        return isinstance(b, list) and len(a) == len(b) and all(map(same, a, b))
    if isinstance(a, float):
        return abs(a - b) <= 1e-13 * max(abs(a), abs(b), 1e-300)
    return a == b


if __name__ == "__main__":
    data = plain(build())
    if "--check" in sys.argv:
        if not same(data, json.loads(OUT.read_text())):
            sys.exit("validation/fixtures.json does not match reference.py. Run: npm run reference")
        print("fixtures.json matches the reference")
    else:
        OUT.write_text(json.dumps(data, indent=2) + "\n", newline="\n")
        print(f"wrote {OUT.name}")
