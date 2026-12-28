#pragma once

#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <cstring>

namespace launcher_strip {

// Coordinates are relative to the item strip. Pitches are in RGB565 pixels.
// The shell keeps the original buttons for input, these are read-only copies.
struct Tile {
    const uint16_t *pixels;
    int x, y, width, height, pitch;
};

// Clip once per tile. Sort spans by column so each destination pixel, including
// the gaps on a partly filled final page, is written exactly once.
inline unsigned compose(uint16_t *dst, int pitch, int x, int y, int width, int height,
                        uint16_t background, const Tile *tiles, size_t count)
{
    struct Span {
        const uint16_t *src;
        int left, right, top, bottom, pitch;
    };
    Span spans[20];
    if (count > 20 || pitch < width || width <= 0 || height <= 0) return 0;
    unsigned n = 0;
    for (size_t i = 0; i < count; ++i) {
        const auto &tile = tiles[i];
        const int left = std::max(tile.x, x), right = std::min(tile.x + tile.width, x + width);
        const int top = std::max(tile.y, y), bottom = std::min(tile.y + tile.height, y + height);
        if (right <= left || bottom <= top) continue;
        if (!tile.pixels || tile.pitch < tile.width) return 0;
        const auto src = tile.pixels + (top - tile.y) * tile.pitch + (left - tile.x);
        unsigned j = n;
        while (j && spans[j-1].left > left - x) {
            spans[j] = spans[j-1];
            --j;
        }
        spans[j] = {src, left - x, right - x, top - y, bottom - y, tile.pitch};
        ++n;
    }
    // Overlapping themed artwork must keep LVGL's original z-order.
    for (unsigned i = 0; i < n; ++i) {
        for (unsigned j = i + 1; j < n && spans[j].left < spans[i].right; ++j) {
            if (spans[i].top < spans[j].bottom && spans[j].top < spans[i].bottom) return 0;
        }
    }
    if (!n) return 0;
    for (int row = 0; row < height; ++row) {
        auto *line = dst + row * pitch;
        int cursor = 0;
        for (unsigned i = 0; i < n; ++i) {
            const auto &s = spans[i];
            if (row < s.top || row >= s.bottom) continue;
            std::fill(line + cursor, line + s.left, background);
            std::memcpy(line + s.left, s.src + (row - s.top) * s.pitch, (s.right - s.left) * sizeof(uint16_t));
            cursor = s.right;
        }
        std::fill(line + cursor, line + width, background);
    }
    return n;
}
} // namespace launcher_strip
