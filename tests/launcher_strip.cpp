#include "../platform/super_s3_216/main/modules/launcher_strip.hpp"
#include <cassert>
#include <cstdio>
#include <vector>

using launcher_strip::Tile;

static void check_layout(int columns, int rows, int w, int h, int count)
{
    const int width = (w + 8)*columns - 8, height = (h + 8)*rows - 8;
    const int pages = (count + columns*rows - 1)/(columns*rows);
    const int pitch = w + 5;
    std::vector<uint16_t> art(count * pitch * h);
    std::vector<Tile> tiles;
    constexpr uint16_t bg = 0x1234, guard = 0xcafe;
    std::vector<uint16_t> reference(pages*width*height, bg);
    for (int k = count - 1; k >= 0; --k) {
        const int x = k/(columns*rows)*width + k%columns*(w+8);
        const int y = k/columns%rows*(h+8);
        auto *src = art.data() + k*pitch*h;
        for (int r = 0; r < h; ++r) {
            for (int c = 0; c < w; ++c) {
                src[r*pitch + c] = reference[(r+y)*pages*width+x+c] =
                    static_cast<uint16_t>(k*899 + r*193 + c);
            }
        }
        tiles.push_back({src,x,y,w,h,pitch});
    }
    const int stride = width + 9;
    std::vector<uint16_t> actual((height+2)*stride);
    for (int offset = 0; offset <= (pages-1)*width; ++offset) {
        const int x = offset%3 ? offset%17 : 0;
        const int y = offset%3 ? offset%h : 0;
        const int cols = width - x - offset%9, lines = offset%3 ? std::min(height-y, offset%67+1) : height;
        std::fill(actual.begin(), actual.end(), guard);
        const auto n = launcher_strip::compose(actual.data()+stride+3, stride, offset+x, y, cols, lines,
                                               bg, tiles.data(), tiles.size());
        for (int r = -1; r <= lines; ++r) {
            for (int c = -3; c < stride-3; ++c) {
                const bool inside = r >= 0 && r < lines && c >= 0 && c < cols;
                const auto expected = inside ? reference[(r+y)*pages*width + offset+x+c] : guard;
                if (!n && inside) assert(expected == bg);
                assert(actual[(r+1)*stride+c+3] == (n ? expected : guard));
            }
        }
    }
}

int main()
{
    check_layout(3,3,140,82,15);
    check_layout(4,2,104,106,15);
    check_layout(3,2,140,74,12);
    uint16_t pixels[4] = {1,2,3,4};
    const Tile overlap[] = {{pixels,0,0,2,2,2},{pixels,1,1,2,2,2}};
    uint16_t dst[9]{};
    assert(!launcher_strip::compose(dst,3,0,0,3,3,9,overlap,2));
    assert(!launcher_strip::compose(dst,1,0,0,3,3,9,overlap,1));
    for (auto v : dst) assert(!v);
    std::puts("Three launcher layouts, partial pages, clips, seams, pitch and fallback guards passed.");
}
