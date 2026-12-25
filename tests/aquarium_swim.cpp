// Host regression. Run from the repository root with a C++20 compiler.
#ifdef NDEBUG
#undef NDEBUG
#endif
#include <array>
#include <cassert>
#include <cstdio>
#include <fstream>
#include <set>
#include <vector>
#include "../platform/super_s3_216/main/modules/aquarium/swim.hpp"

int main()
{
    constexpr int sizes[][2] = {{50,39},{38,40},{25,14},{30,33},{62,28},{42,28},{24,18},{36,24}};
    std::ifstream input;
    for (int kind = 0; kind < 8; ++kind) {
        if (kind == 0 || kind == 4) {
            input = std::ifstream(kind ? "brookesia-apps/aquarium/src/res/reef-fish.bin"
                                      : "brookesia-apps/aquarium/src/res/scene.bin", std::ios::binary);
            assert(input);
            input.seekg(4 + (kind ? 0 : 160 * 160 * 4));
        }
        const auto [w,h] = sizes[kind];
        const int n = w * h, rows = h + swim::padding * 2;
        std::vector<uint8_t> data(6*n);
        input.read(reinterpret_cast<char *>(data.data()), data.size());
        assert(input);
        std::set<std::vector<uint16_t>> unique;
        for (int width = w / 2; width <= w; ++width) {
            std::vector<uint16_t> map(width * rows + 2, 0xFFFF);
            swim::Shape shape{map.data() + 1};
            for (int phase = 0; phase < swim::phases; ++phase) {
                const auto *pixels = data.data() + (phase / 3) * 3 * n;
                const auto *alpha = pixels + 2 * n;
                swim::pose(shape,kind,w,h,width,phase,alpha);
                assert(map.front() == 0xFFFF && map.back() == 0xFFFF);
                assert(0 <= shape.first && shape.first < shape.end && shape.end <= rows);
                std::vector<uint16_t> actual;
                for (int y = 0; y < rows; ++y) {
                    for (int x = 0; x < width; ++x) {
                        const int pos = shape.map[y*width+x] - 1;
                        assert(pos >= -1 && pos < n);
                        if (pos >= 0) {
                            assert(alpha[pos] && y >= shape.first && y < shape.end);
                            actual.push_back(pixels[2*pos] + 256*pixels[2*pos + 1]);
                        } else actual.push_back(0);
                    }
                }
                if (width == w) unique.insert(actual);
            }
        }
        std::printf("species %d: %zu distinct poses\n", kind, unique.size());
        std::fflush(stdout);
        assert(unique.size() == swim::phases);
    }
}
