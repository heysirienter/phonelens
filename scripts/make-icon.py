from PIL import Image, ImageDraw

S = 1024


def make(size: int) -> Image.Image:
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # 深色圆角底
    r = int(S * 0.22)
    d.rounded_rectangle([0, 0, S - 1, S - 1], radius=r, fill=(20, 19, 23, 255))
    # 紫色描边
    pad = int(S * 0.03)
    d.rounded_rectangle(
        [pad, pad, S - 1 - pad, S - 1 - pad],
        radius=int(r * 0.92),
        outline=(138, 92, 243, 255),
        width=int(S * 0.035),
    )
    # 镜头外圈
    cx = cy = S // 2
    outer = int(S * 0.30)
    d.ellipse(
        [cx - outer, cy - outer, cx + outer, cy + outer],
        outline=(204, 182, 254, 255),
        width=int(S * 0.055),
    )
    # 镜头内圈
    inner = int(S * 0.235)
    d.ellipse(
        [cx - inner, cy - inner, cx + inner, cy + inner],
        fill=(10, 10, 13, 255),
        outline=(138, 92, 243, 255),
        width=int(S * 0.025),
    )
    # 高光
    h = int(S * 0.09)
    d.ellipse([cx - h * 1.6, cy - h * 1.9, cx - h * 0.5, cy - h * 0.8], fill=(204, 182, 254, 235))
    # 取景框四角
    w = int(S * 0.06)
    L = int(S * 0.05)
    def corner(x: int, y: int, dx: int, dy: int) -> None:
        d.line([(x, y + dy * L), (x, y), (x + dx * L, y)], fill=(204, 182, 254, 255), width=w)

    a = int(S * 0.13)
    corner(a, a, 1, 1)
    corner(S - 1 - a, a, -1, 1)
    corner(a, S - 1 - a, 1, -1)
    corner(S - 1 - a, S - 1 - a, -1, -1)
    return img.resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    import sys
    out_ico, out_png = sys.argv[1], sys.argv[2]
    sizes = [16, 24, 32, 48, 64, 128, 256]
    ico_images = [make(s) for s in sizes]
    ico_images[-1].save(out_ico, format="ICO", sizes=[(s, s) for s in sizes])
    make(512).save(out_png, format="PNG")
    print("icon written:", out_ico, out_png)
