#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>

namespace swim {
constexpr int phases = 6;
constexpr int padding = 2;
constexpr int wave[] = {0, 1, 2, 0, -1, -2};
constexpr unsigned period_ms[] = {122, 161, 98, 222, 125, 172, 95, 235};

// Generate only the current pose from the two original pixel-art keyframes.
// The coordinate map keeps the head stable while the tail sweeps. For the
// ray, turtle and jellyfish the moving parts are wings, fins and bell.
struct Shape {
    uint16_t *map = nullptr;
    int phase = -1, width = 0;
    int first = 0, end = 0;
};

inline int rounded(int n, int d)
{
    return (n + (n < 0 ? -d / 2 : d / 2)) / d;
}

#if defined(__GNUC__) && !defined(__clang__)
__attribute__((optimize("O3")))
#endif
inline void pose(Shape &result, int kind, int w, int h, int projected, int phase, const uint8_t *alpha)
{
    if (!result.map || (result.phase == phase && result.width == projected)) return;
    result.phase = phase;
    result.width = projected;
    result.first = h + 2 * padding;
    result.end = 0;
    const int stroke = wave[phase];
    const int trail = wave[(phase + phases - 1) % phases];
    const int tail = std::max(1, w * (kind == 4 ? 47 : 40) / 100);
    uint8_t columns[64];
    int8_t sweeps[64];
    for (int u = 0; u < projected; ++u) {
        const int x = (2 * u + 1) * w / (2 * projected);
        columns[u] = x;
        sweeps[u] = x < tail ? rounded(stroke * (tail - x), tail) : 0;
    }
    // A row at a time keeps writes sequential in external RAM.
    for (int v = 0; v < h + 2 * padding; ++v) {
        for (int u = 0; u < projected; ++u) {
            const int x = columns[u], sweep = sweeps[u];
            int sx = x, sy = v - padding;
            if (kind == 3) {
                if (sy < h / 2) {
                    // Expand the bell on the recovery stroke.
                    sx += rounded((2 * x - w) * stroke, w);
                    sy += rounded(stroke * (h / 2 - sy), h / 2);
                } else {
                    sx -= rounded(trail * (2 * sy - h), h);
                }
            } else if (kind == 5) {
                const int wing = std::max(0, w - std::abs(2 * x - w));
                const int edge = std::max(0, std::abs(2 * sy - h) - h / 4);
                sy -= x < w / 3 ? sweep : rounded(stroke * edge * wing, h * w);
            } else if (kind == 7) {
                if (x > w / 3 && x < 3 * w / 4 && sy >= 2 * h / 3) {
                    sx += rounded(stroke * (3 * sy - 2 * h), h);
                    sy -= rounded(stroke * (3 * sy - 2 * h), h);
                }
            } else {
                sy -= kind == 2 ? rounded(sweep, 2) : sweep;
            }
            // Index zero is transparent. Store one-based indices so clipped
            // tips and fully transparent margins require no pixel reads.
            int index = 0;
            if (sx >= 0 && sx < w && sy >= 0 && sy < h && alpha[sy * w + sx]) {
                index = 1 + sy * w + sx;
                result.first = std::min(result.first, v);
                result.end = std::max(result.end, v + 1);
            }
            result.map[v * projected + u] = static_cast<uint16_t>(index);
        }
    }
}

inline float approach(float speed, float target, float change)
{
    return speed + std::clamp(target - speed, -change, change);
}
} // namespace swim
