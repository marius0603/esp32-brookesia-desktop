"""Scale the original aquarium pixel art and build its native view document."""
from array import array
import json
from pathlib import Path
import struct
import sys

from PIL import Image, ImageDraw, ImageOps

APP = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(APP.parents[1] / "tools"))
from build_wallpaper_render import rle_pixels
from reef_art import REEF_FISH, fish_image, with_coral

ART = APP / "art"
RES = APP / "src/res"
BAND_HEIGHT = 60
FISH = [
    ("gold", 78, 68, 1),
    ("moon", 105, 105, -1),
    ("school", 111, 43, 1),
    ("school", 124, 52, 1),
    ("school", 134, 40, 1),
    ("school", 121, 32, 1),
    ("jelly", 41, 51, 1),
    ("shark", 48, 37, 1),
    ("ray", 56, 110, -1),
    ("clown", 88, 113, 1),
    ("turtle", 94, 121, -1),
]
FISH_SCALE = {"gold": 3, "moon": 3, "school": 2, "jelly": 2,
              "shark": 3, "ray": 3, "clown": 2, "turtle": 2}
FISH_SIZE = {"gold": (50, 39), "moon": (38, 40), "school": (25, 14), "jelly": (30, 33), **REEF_FISH}
GRASS_BOXES = [(0, 93, 54, 159), (119, 99, 160, 160)]
GRASS_COLORS = [("#185345", "#1c8977", "#65b04e"), ("#193c48", "#216075", "#4b8993")]


def rgb565(image):
    rgb = image.convert("RGB").tobytes()
    pixels = array("H", ((red >> 3) << 11 | (green >> 2) << 5 | (blue >> 3)
                         for red, green, blue in zip(rgb[::3], rgb[1::3], rgb[2::3])))
    if sys.byteorder != "little":
        pixels.byteswap()
    return pixels.tobytes()


def write_grass():
    themes = ("day", "night")
    originals = [Image.open(ART / f"{theme}.png").convert("RGB") for theme in themes]
    underlays = [Image.open(ART / f"under-grass-{theme}.png").convert("RGBA") for theme in themes]
    palette = Image.new("RGB", (3, 2))
    colors = [tuple(bytes.fromhex(color[1:])) for row in GRASS_COLORS for color in row]
    palette.putdata(colors)
    day_indices = {color: i + 1 for i, color in enumerate(colors[:3])}
    rgb_backings = [rgb565(underlay) for underlay in underlays]
    masks, underpaint = bytearray(), bytearray()
    for left, top, right, bottom in GRASS_BOXES:
        for y in range(top, bottom):
            for x in range(left, right):
                ink = day_indices.get(originals[0].getpixel((x, y)), 0)
                assert all(layer.getpixel((x, y))[3] == (255 if ink else 0) for layer in underlays)
                masks.append(ink)
                if ink:
                    assert originals[1].getpixel((x, y)) == colors[ink + 2]
                    offset = (y * 160 + x) * 2
                    for pixels in rgb_backings:
                        underpaint.extend(pixels[offset:offset + 2])
    assert sum(bool(ink) for ink in masks) == sum(rgb in day_indices for rgb in originals[0].getdata())
    (RES / "grass.bin").write_bytes(b"AQG1" + rgb565(palette) + masks + underpaint)


def write_native_image(image, path, compressed):
    width, height = image.size
    alpha = image.getchannel("A").tobytes() if image.mode == "RGBA" else b""
    color_format = 0x14 if alpha else 0x12
    raw = rgb565(image) + alpha
    header = struct.pack("<BBHHHHH", 0x19, color_format, 8 if compressed else 0,
                         width, height, width * 2, 0)
    if compressed:
        encoded = rle_pixels(raw)
        raw = struct.pack("<III", 1, len(encoded), len(raw)) + encoded
    path.write_bytes(header + raw)


def write_json(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(content, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def place(x, y, w, h):
    return {"mode": "absolute", "x": x, "y": y, "width": w, "height": h}


def container(name, x, y, w, h, **extra):
    return {"type": "container", "id": name, "placement": place(x, y, w, h),
            "commonProps": {"clickable": False, "scrollable": False},
            "style": {"bgOpacity": 0, "padding": 0, "borderWidth": 0}, **extra}


def label(name, text, x, y, w, h, size=22, center=False):
    return {"type": "label", "id": name, "placement": place(x, y, w, h),
            "style": {"font": "${font.zh_CN}", "fontSize": size,
                      "textColor": "#dcf4e6", "textAlign": "center" if center else "left"},
            "labelProps": {"text": text}}


def button(name, text, x, y, w, h=48):
    value = container(name, x, y, w, h, children=[label("label", text, 0, 10, w, 30, 22, True)])
    value["commonProps"]["clickable"] = True
    value["style"].update(bgColor="#0B353E", bgOpacity=255, radius=6,
                          borderColor="#467D78", borderWidth=1)
    value["events"] = [{"type": "clicked", "action": name}]
    return value


def picture(name, image, x, y, w, h, moves=False):
    node = container(name, x, y, w, h)
    node.update(type="image", imageProps={"src": "${image." + image + "}", "innerAlign": "center"})
    if moves:
        node["bindings"] = {"placement.x": "x", "placement.y": "y", "commonProps.hidden": "hidden"}
    return node


def main():
    images_dir = RES / "images"
    images_dir.mkdir(parents=True, exist_ok=True)
    images = []
    packed_scene = bytearray(b"AQF1")
    packed_reef = bytearray(b"AQX1")

    def export(name, art, extension, compressed=True):
        filename = name + extension
        dest = images_dir / filename
        if extension == ".bin":
            write_native_image(art, dest, compressed)
        else:
            art.save(dest, optimize=True)
        images.append(dict(id=name, src=filename, width=art.width, height=art.height, preload=(name == "launcher_icon")))

    for light in ("day", "night"):
        with Image.open(ART / (light + ".png")) as art:
            assert art.size == (160, 160)
            backdrop = with_coral(art.convert("RGB"), light == "night")
            packed_scene.extend(rgb565(backdrop))
            scene = backdrop.resize((480, 480), Image.Resampling.NEAREST)
            for band, y in enumerate(range(0, 480, BAND_HEIGHT)):
                export(f"{light}{band}", scene.crop((0, y, 480, y + BAND_HEIGHT)), ".bin")

    sizes = {}
    for kind, scale in FISH_SCALE.items():
        for phase in range(2):
            source_art = fish_image(kind, phase) if kind in REEF_FISH else Image.open(ART / f"{kind}{phase}.png")
            with source_art as art:
                assert art.size == FISH_SIZE[kind]
                packed = packed_reef if kind in REEF_FISH else packed_scene
                packed.extend(rgb565(art))
                packed.extend(art.getchannel("A").tobytes())
                size = (art.width * scale, art.height * scale)
                sizes[kind] = size
                expanded = art.resize(size, Image.Resampling.NEAREST)
                if kind == "jelly":
                    export(f"jelly{phase}", expanded, ".png")
                else:
                    extension = ".bin" if kind == "school" else ".png"
                    export(f"{kind}_r{phase}", expanded, extension, compressed=False)
                    export(f"{kind}_l{phase}", ImageOps.mirror(expanded), extension, compressed=False)
    (RES / "scene.bin").write_bytes(packed_scene)
    (RES / "reef-fish.bin").write_bytes(packed_reef)
    write_grass()

    icon = Image.new("RGBA", (46, 46))
    pen = ImageDraw.Draw(icon)
    pen.rounded_rectangle((1, 1, 44, 44), radius=9, fill="#164A57", outline="#40878A")
    pen.line((4, 29, 14, 29, 18, 32, 31, 32, 35, 29, 42, 29), fill="#247365", width=2)
    with Image.open(ART / "gold0.png") as art:
        fish = art.crop(art.getbbox())
        fish.thumbnail((34, 26), Image.Resampling.NEAREST)
        icon.alpha_composite(fish, ((46-fish.width)//2, 9))
    export("launcher_icon", icon.resize((92, 92), Image.Resampling.NEAREST), ".png")
    write_json(images_dir / "index.json", {"type": "imageSet", "images": images})

    nodes = []
    for kind, (_, height) in sizes.items():
        rows = [y * 3 - height // 2 for species, _, y, _ in FISH if species == kind]
        row_refresh = container(kind + "Rows", 0, min(rows), 480, max(rows) - min(rows) + height,
                                bindings={"placement.y": "y", "placement.height": "h", "style.bgColor": "color"})
        row_refresh["style"]["bgColor"] = "#000000"
        nodes.append(row_refresh)
    bubble_rows = container("bubbleRows", 0, 388, 480, 7,
                            bindings={"placement.y": "y", "placement.height": "h", "style.bgColor": "color"})
    bubble_rows["style"]["bgColor"] = "#000000"
    nodes.append(bubble_rows)
    # The legacy subtree is hidden during native rendering. Bind only the
    # already resident icon until JS actually needs its fallback images.
    nodes.extend(picture(f"backdrop{band}", "launcher_icon", 0, y, 480, BAND_HEIGHT)
                 for band, y in enumerate(range(0, 480, BAND_HEIGHT)))
    bubble = container("bubble", 394, 388, 7, 7, bindings={"placement.y": "y"})
    bubble["style"].update(radius=4, borderWidth=1, borderColor="#87C8BC")
    nodes.append(bubble)
    ripple = container("ripple", 0, 0, 20, 20, bindings={
        "placement.x": "x", "placement.y": "y", "placement.width": "w",
        "placement.height": "h", "commonProps.hidden": "hidden",
    })
    ripple["commonProps"]["hidden"] = True
    ripple["style"].update(radius=32767, borderWidth=2, borderColor="#A5EAD8")
    nodes.append(ripple)
    for i, (kind, x, y, _) in enumerate(FISH):
        w, h = sizes[kind]
        nodes.append(picture(f"fish{i}", "launcher_icon", x * 3 - w // 2, y * 3 - h // 2, w, h, True))

    legacy = container("legacy", 0, 0, 480, 480, children=nodes,
                       bindings={"commonProps.hidden": "hidden"})
    legacy["commonProps"]["hidden"] = True
    nodes = [legacy]
    surface = container("nativeSurface", 0, 0, 480, 480, bindings={"commonProps.hidden": "hidden"})
    surface["type"] = "frameView"
    surface["frameViewProps"] = {"autoRegisterOutput": False, "outputName": "local.aquarium.surface",
                                 "colorFormat": "RGB565"}
    surface["commonProps"]["hidden"] = True
    nodes.append(surface)
    touch = container("water", 0, 0, 480, 440)
    touch["commonProps"].update(clickable=True, pressLock=True)
    touch["events"] = [
        {"type": event, "action": name}
        for event, name in (("pressed", "waterPress"), ("released", "waterRelease"), ("pressLost", "waterCancel"))
    ]
    book = button("book", "鱼册", 24, 21, 86, 51)
    book["style"].update(bgColor="#072B36", borderColor="#15515C", radius=16)
    book["children"][0]["style"]["textColor"] = "#BFE8C6"
    nodes.extend([touch, book])

    options = [button(name, text, 24 + i % 2 * 222, 75 + i // 2 * 78, 210, 68)
               for i, (name, text) in enumerate((
                   ("gold", "金鳞"), ("moon", "月影"), ("school", "蓝线鱼"), ("jelly", "水母"),
                   ("shark", "鲨鱼"), ("ray", "魔鬼鱼"), ("clown", "小丑鱼"), ("turtle", "海龟")))]
    for option in options:
        option["bindings"] = {"style.bgColor": "color", "style.borderColor": "edge"}
        option["style"].update(radius=17, borderWidth=1)
        option["children"][0]["placement"] = place(74, 19, 95, 32)
        name = option["id"]
        icon = picture("preview", "jelly0" if name == "jelly" else name + "_r0", 8, 8, 62, 52)
        icon["imageProps"]["innerAlign"] = "contain"
        option["children"].append(icon)
        chosen = container("chosen", 177, 24, 19, 19, bindings={"commonProps.hidden": "hidden"})
        chosen["commonProps"]["hidden"] = True
        chosen["style"].update(bgColor="#85F3DC", bgOpacity=255, radius=10)
        option["children"].append(chosen)
    description = label("description", "好奇 · 喜欢靠近水波", 22, 394, 436, 32, 21, True)
    description["bindings"] = {"labelProps.text": "text"}
    stock_status = label("stockStatus", "", 138, 30, 218, 29, 19, True)
    stock_status["bindings"] = {"labelProps.text": "text"}
    stock_status["style"]["textColor"] = "#85F3DC"
    dismiss = button("dismiss", "关闭", 368, 18, 88, 49)
    dismiss["style"].update(radius=16)
    panel = container("sheet", 0, 0, 480, 440, children=[
        label("heading", "鱼册", 28, 22, 108, 40, 28), dismiss, *options, description, stock_status,
    ])
    panel["commonProps"].update(clickable=True, hidden=True)
    panel["style"].update(bgColor="#032432", bgOpacity=255)
    panel["bindings"] = {"commonProps.hidden": "hidden"}
    nodes.append(panel)
    write_json(RES / "screens/main.json", {"type": "viewScreen", "id": "main",
               "commonProps": {"scrollable": False}, "style": {"bgColor": "#0D3440", "padding": 0},
               "children": nodes})


if __name__ == "__main__":
    main()
