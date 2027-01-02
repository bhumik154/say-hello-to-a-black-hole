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

from mpmath import acos, asin, atan2, cos, exp, findroot, mp, mpf, pi, quad, sin, sqrt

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


def path_from_camera(r_cam, elevation, view_angle, roll):
    """Where a camera ray meets the disk plane, and where it ends up.

    The camera sits `elevation` above the plane y = 0, at (0, sin, cos) r_cam.
    It looks `view_angle` away from the hole, `roll` round from straight up
    towards +x. Light stays in one plane through the hole, so the crossings
    follow from the swept angle alone.
    """
    e, a, w = mpf(elevation), mpf(view_angle), mpf(roll)
    out = (mpf(0), sin(e), cos(e))
    side = (sin(w), cos(w) * cos(e), -cos(w) * sin(e))
    b = mpf(r_cam) * sin(a) / sqrt(f(r_cam))
    inward = swept_angle(b, r_cam)
    total = inward + swept_angle(b, None)
    # out.y cos(phi) + side.y sin(phi) = 0
    phi = atan2(-out[1], side[1]) % pi
    crossings = []
    while phi < total:
        target = abs(phi - inward)
        # solved for 1/r, between almost infinity and almost the turning point
        u = findroot(lambda v: swept_angle(b, 1 / v) - target,
                     (mpf(10) ** -9, (1 - mpf(10) ** -12) / turning_point(b)), solver="anderson", tol=mpf(10) ** -36)
        r = 1 / u
        x, z = (out[i] * cos(phi) + side[i] * sin(phi) for i in (0, 2))
        crossings.append({"r": r, "x": r * x, "z": r * z})
        phi += pi
    return {"rCam": mpf(r_cam), "elevation": e, "viewAngle": a, "roll": w, "crossings": crossings,
            "leaves": [out[i] * cos(total) + side[i] * sin(total) for i in range(3)]}


def eye(nm):
    """CIE 1931 response of the eye (Wyman, Sloan and Shirley 2013, multi-lobe fit)."""
    def lobe(peak, height, left, right):
        return height * exp(-((nm - peak) * (left if nm < peak else right)) ** 2 / 2)
    num = mpf
    return (
        lobe(num("599.8"), num("1.056"), num("0.0264"), num("0.0323"))
        + lobe(num("442.0"), num("0.362"), num("0.0624"), num("0.0374"))
        + lobe(num("501.1"), num("-0.065"), num("0.0490"), num("0.0382")),
        lobe(num("568.8"), num("0.821"), num("0.0213"), num("0.0247"))
        + lobe(num("530.9"), num("0.286"), num("0.0613"), num("0.0322")),
        lobe(num("437.0"), num("1.217"), num("0.0845"), num("0.0278"))
        + lobe(num("459.0"), num("0.681"), num("0.0385"), num("0.0725")),
    )


def glow(kelvin):
    """Visible light of a blackbody as CIE X, Y, Z, in W m^-2 sr^-1 times the eye's response."""
    h = 2 * pi * HBAR
    def part(i):
        def radiance(nm):
            metres = nm * mpf("1e-9")
            planck = 2 * h * C**2 / metres**5 / (exp(h * C / (metres * K_B * mpf(kelvin))) - 1)
            return planck * eye(nm)[i] * mpf("1e-9")
        # split where the fitted lobes change shape
        return quad(radiance, [360, 437, 442, 459, 501.1, 530.9, 568.8, 599.8, 700, 830])
    return {"kelvin": mpf(kelvin), "xyz": [part(i) for i in range(3)]}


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
        "paths": [
            path_from_camera(r_cam, mpf(e) * pi / 180, mpf(a) * pi / 180, mpf(w) * pi / 180)
            for r_cam, e, a, w in (
                ("21.6", "13", "8", "0"), ("21.6", "13", "10", "25"), ("21.6", "13", "15", "180"),
                ("21.6", "5", "7.5", "10"), ("21.6", "5", "9", "170"), ("21.6", "60", "12", "75"),
                ("21.6", "88", "20", "-120"), ("12.5", "13", "14", "-40"), ("12.5", "30", "25", "140"),
                ("60", "13", "3", "0"), ("60", "40", "6", "200"),
            )
        ],
        "glow": [glow(t) for t in ("1500", "2500", "4500", "6500", "9000", "13000")],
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
