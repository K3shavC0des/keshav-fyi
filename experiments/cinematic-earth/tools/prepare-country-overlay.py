"""Offline rasterizer; needs Pillow and pyproj, not runtime/npm dependencies.

Extract https://surveyofindia.gov.in/documents/Outline_of_India.rar, then run:
python prepare-country-overlay.py /path/to/Outline_of_India
All official outline vertices are reprojected and rasterized; none are manually edited.
"""
import argparse
import hashlib
import json
import math
import struct
from pathlib import Path

from PIL import Image, ImageDraw
from pyproj import CRS, Transformer

parser = argparse.ArgumentParser()
parser.add_argument("source", type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parents[3]
output = Path(__file__).resolve().parents[1] / "public/textures"
width, height, scale = 2048, 1024, 3
size = (width * scale, height * scale)


def pixel(point):
    lon, lat = point
    return ((lon + 180) / 360 * size[0], (90 - lat) / 180 * size[1])


source = (args.source / "Outline_of_India.shp").read_bytes()
assert struct.unpack_from("<i", source, 32)[0] == 5, "Expected polygon shapefile"
transform = Transformer.from_crs(
    CRS.from_wkt((args.source / "Outline_of_India.prj").read_text()),
    CRS.from_epsg(4326), always_xy=True,
)
india_mask = Image.new("L", size)
draw = ImageDraw.Draw(india_mask)
offset, vertex_count, part_count = 100, 0, 0
while offset < len(source):
    _, length = struct.unpack_from(">2i", source, offset)
    record = source[offset + 8:offset + 8 + length * 2]
    offset += 8 + length * 2
    kind = struct.unpack_from("<i", record)[0]
    if kind == 0:
        continue
    assert kind == 5
    parts, count = struct.unpack_from("<2i", record, 36)
    starts = list(struct.unpack_from(f"<{parts}i", record, 44)) + [count]
    numbers = struct.unpack_from(f"<{count * 2}d", record, 44 + parts * 4)
    xs, ys = numbers[::2], numbers[1::2]
    lons, lats = transform.transform(xs, ys)
    rings = []
    for start, end in zip(starts, starts[1:]):
        area = sum(xs[i] * ys[i + 1] - xs[i + 1] * ys[i] for i in range(start, end - 1))
        rings.append((area, [pixel(p) for p in zip(lons[start:end], lats[start:end])]))
    # Shapefile outer rings are clockwise; holes are counterclockwise.
    for area, points in sorted(rings, key=lambda r: abs(r[0]), reverse=True):
        draw.polygon(points, fill=255 if area < 0 else 0)
    vertex_count += count
    part_count += parts

world = json.loads((root / "public/world-countries.json").read_text())
canada = next(country for country in world if country["name"] == "Canada")
canada_mask = Image.new("L", size)
draw = ImageDraw.Draw(canada_mask)
polygons = canada["coordinates"] if canada["type"] == "MultiPolygon" else [canada["coordinates"]]
for polygon in polygons:
    for i, ring in enumerate(polygon):
        draw.polygon([pixel(p) for p in ring], fill=255 if i == 0 else 0)

overlay = Image.new("RGBA", size)
india = Image.new("RGBA", size, "white")
draw = ImageDraw.Draw(india)
# Flag-like horizontal bands, geographically clipped to the official outline.
north, south = 37.15, 6.75
for upper, lower, color in [
    (north, north - (north - south) / 3, "#ff9933"),
    (south + (north - south) / 3, south, "#138808"),
]:
    draw.rectangle((0, pixel((0, upper))[1], size[0], pixel((0, lower))[1]), fill=color)
cx, cy = pixel((79.0, 22.0))
radius = size[0] / 360 * 0.9
draw.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), outline="#000080", width=scale)
for spoke in range(24):
    angle = spoke * math.tau / 24
    draw.line((cx, cy, cx + radius * math.cos(angle), cy + radius * math.sin(angle)), fill="#000080", width=scale)
india.putalpha(india_mask.point(lambda value: round(value * 0.84)))
overlay.alpha_composite(india)

flag = Image.new("RGBA", size, "white")
draw = ImageDraw.Draw(flag)
left, right = -141.0, -52.6
quarter = (right - left) / 4
draw.rectangle((0, 0, pixel((left + quarter, 0))[0], size[1]), fill="#ff0000")
draw.rectangle((pixel((right - quarter, 0))[0], 0, size[0], size[1]), fill="#ff0000")
# A small eleven-point maple-leaf motif; no flag image/service is fetched at runtime.
leaf = [(0, -1), (.18, -.65), (.4, -.78), (.32, -.22), (.65, -.5), (.72, -.25), (1, -.3), (.87, .03), (1.12, .12), (.45, .62), (.55, .88), (.08, .78), (.04, 1.2), (-.04, 1.2), (-.08, .78), (-.55, .88), (-.45, .62), (-1.12, .12), (-.87, .03), (-1, -.3), (-.72, -.25), (-.65, -.5), (-.32, -.22), (-.4, -.78), (-.18, -.65)]
draw.polygon([pixel((-98 + x * 6.5, 62 - y * 6.0)) for x, y in leaf], fill="#ff0000")
flag.putalpha(canada_mask.point(lambda value: round(value * 0.84)))
overlay.alpha_composite(flag)

usa = next(country for country in world if country["name"] == "United States of America")
regions = {
    "contiguous": {"bounds": (-125, 24.5, -66, 49.5), "polygons": []},
    "alaska": {"bounds": (-172, 53, -129, 72), "polygons": []},
    "hawaii": {"bounds": (-160.3, 18.5, -154, 23), "polygons": []},
}
for polygon in usa["coordinates"]:
    ring = polygon[0]
    region = "hawaii" if max(p[1] for p in ring) < 25 else "alaska" if min(p[0] for p in ring) < -129 else "contiguous"
    regions[region]["polygons"].append(polygon)
for region in regions.values():
    mask = Image.new("L", size)
    draw = ImageDraw.Draw(mask)
    for polygon in region["polygons"]:
        for i, ring in enumerate(polygon):
            draw.polygon([pixel(p) for p in ring], fill=255 if i == 0 else 0)
    flag = Image.new("RGBA", size, "white")
    draw = ImageDraw.Draw(flag)
    west, south, east, north = region["bounds"]
    stripe = (north - south) / 13
    for i in range(13):
        draw.rectangle((0, pixel((0, north - stripe * i))[1], size[0], pixel((0, north - stripe * (i + 1)))[1]), fill="#b22234" if i % 2 == 0 else "white")
    canton_east, canton_south = west + (east - west) * .4, north - stripe * 7
    x0, y0 = pixel((west, north))
    x1, y1 = pixel((canton_east, canton_south))
    draw.rectangle((x0, y0, x1, y1), fill="#3c3b6e")
    radius = min((x1 - x0) / 30, (y1 - y0) / 25)
    for row in range(9):
        count = 6 if row % 2 == 0 else 5
        for col in range(count):
            cx = x0 + (col + (0.5 if count == 6 else 1)) * (x1 - x0) / 6
            cy = y0 + (row + .5) * (y1 - y0) / 9
            star = []
            for point in range(10):
                angle = -math.pi / 2 + point * math.pi / 5
                r = radius * (1 if point % 2 == 0 else .4)
                star.append((cx + math.cos(angle) * r, cy + math.sin(angle) * r))
            draw.polygon(star, fill="white")
    flag.putalpha(mask.point(lambda value: round(value * .84)))
    overlay.alpha_composite(flag)

output.mkdir(parents=True, exist_ok=True)
overlay = overlay.resize((width, height), Image.Resampling.LANCZOS)
overlay.save(output / "country-flags.png", optimize=True)
metadata = {
    "india": {
        "source": "https://surveyofindia.gov.in/documents/Outline_of_India.rar",
        "publisher": "Survey of India, Government of India",
        "shapefileSHA256": hashlib.sha256(source).hexdigest(),
        "originalCRS": "LCC_WGS84; original PRJ used for WGS84 reprojection",
        "verticesRasterized": vertex_count,
        "ringsRasterized": part_count,
        "usage": "https://surveyofindia.gov.in/documents/ibd-vectorformat.pdf",
        "acknowledgement": "Source: Survey of India, Government of India.",
    },
    "canada": {
        "source": "https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_admin_0_countries.geojson",
        "publisher": "Natural Earth",
        "licence": "Public domain",
    },
    "usa": {
        "source": "https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_admin_0_countries.geojson",
        "publisher": "Natural Earth",
        "licence": "Public domain",
        "regions": ["Contiguous United States", "Alaska", "Hawaii"],
    },
    "output": {"width": width, "height": height, "projection": "Equirectangular, WGS84"},
}
(output / "country-flags.sources.json").write_text(json.dumps(metadata, indent=2) + "\n")
print(json.dumps({"vertices": vertex_count, "rings": part_count, "pngBytes": (output / "country-flags.png").stat().st_size}))
