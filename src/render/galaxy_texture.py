import numpy as np
from pathlib import Path


def build_galaxy_texture(size=512, path=None):
    """Bake a Milky-Way-band skybox: a diagonal glowing star band with a
    core-ward bulge and a dust lane, seen from inside the galactic disk
    (rather than a face-on spiral)."""
    rng = np.random.default_rng(7)
    x = np.linspace(-1.0, 1.0, size)
    y = np.linspace(-1.0, 1.0, size)
    xx, yy = np.meshgrid(x, y)

    # Rotate into band-aligned coordinates: `along` runs the length of the
    # band, `across` is the perpendicular distance from its centerline.
    band_angle = np.radians(28.0)
    across = xx * np.cos(band_angle) - yy * np.sin(band_angle)
    along = xx * np.sin(band_angle) + yy * np.cos(band_angle)

    # Soft glowing band: wide Gaussian falloff perpendicular to the band.
    band = np.exp(-((across / 0.34) ** 2))

    # Core-ward bulge: brighter blob offset toward one end of the band, as
    # seen looking in toward the galactic center rather than dead-center.
    core_along, core_width = 0.35, 0.30
    bulge = np.exp(-(((along - core_along) / core_width) ** 2)) * np.exp(-((across / 0.22) ** 2))

    # Dust lane: a dark stripe offset slightly from the density peak.
    dust_offset = 0.05
    dust_lane = np.exp(-(((across - dust_offset) / 0.055) ** 2))

    # Scattered star field: sparse bright points, denser inside the band,
    # thinning out toward the edges of the frame.
    star_prob = rng.random((size, size))
    star_density = 0.10 + 0.90 * band
    star_mask = star_prob > (1.0 - 0.05 * star_density)
    star_intensity = rng.random((size, size)) ** 3
    stars = np.where(star_mask, star_intensity, 0.0)

    # Fine noise texture within the band for a mottled, dusty look.
    noise = rng.random((size, size))
    grain = np.clip(0.20 + 0.30 * noise, 0.0, 1.0) * band

    glow = np.clip(band * 0.55 + bulge * 0.9, 0.0, 1.0)
    glow *= (1.0 - 0.55 * dust_lane)

    # Build RGB texture: warm cream/gold band and bulge, cool faint stars.
    r = 0.02 + 0.55 * glow + 0.16 * grain + 0.9 * stars
    g = 0.02 + 0.46 * glow + 0.15 * grain + 0.85 * stars
    b = 0.05 + 0.38 * glow + 0.14 * grain + 0.8 * stars

    tex = np.stack([r, g, b], axis=-1)
    tex = np.clip(tex, 0.0, 1.0)
    tex = (tex * 255.0).astype(np.uint8)

    if path is not None:
        out_path = Path(path)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        from PIL import Image

        Image.fromarray(tex, mode='RGB').save(out_path)

    return tex


if __name__ == '__main__':
    build_galaxy_texture(path='assets/galaxy_skybox.png')
