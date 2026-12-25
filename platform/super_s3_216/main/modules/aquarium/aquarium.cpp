#include "aquarium.hpp"
#include "swim.hpp"

#include <algorithm>
#include <array>
#include <bit>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <memory>

#include "boost/json/array.hpp"
#include "esp_attr.h"
#include "esp_heap_caps.h"
#include "esp_lv_adapter.h"
#include "esp_timer.h"
#include "lvgl.h"
#include "src/core/lv_obj_event_private.h"
#include "src/misc/cache/instance/lv_image_cache.h"

extern "C" bool brookesia_board_aquarium_visible();
extern "C" bool brookesia_board_screen_asleep();
extern "C" int brookesia_board_water_roll_mg();

namespace {
constexpr int width = 480, height = 480, background_scale = 3, background_width = width / background_scale;
constexpr int band_height = 60, canvas_bands = height / band_height;
constexpr size_t band_bytes = width * band_height * sizeof(uint16_t);
constexpr int animation_ms = 32, behavior_ms = 120;
constexpr int background_bytes = background_width * background_width * 2;
constexpr const char *asset_path = "/sdcard/apps/local.aquarium/res/scene.bin";
constexpr const char *reef_fish_path = "/sdcard/apps/local.aquarium/res/reef-fish.bin";
constexpr const char *grass_path = "/sdcard/apps/local.aquarium/res/grass.bin";
constexpr uint32_t ram_caps = MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT;

struct Species {
    const char *name;
    int w, h, scale;
    float speed, top, bottom;
};
constexpr Species species[] = {
    {"gold", 50, 39, 3, 30, 60, 378}, {"moon", 38, 40, 3, 18, 75, 370},
    {"school", 25, 14, 2, 32, 66, 365}, {"jelly", 30, 33, 2, 0, 77, 337},
    {"shark", 62, 28, 3, 41, 68, 245}, {"ray", 42, 28, 3, 21, 162, 376},
    {"clown", 24, 18, 2, 24, 145, 351},
    {"turtle", 36, 24, 2, 15, 59, 377},
};
static_assert(std::all_of(std::begin(species), std::end(species),
    [](const Species &s) { return s.w <= 64 && s.scale <= 3; }));
constexpr unsigned original_stock = 15, all_stock = (1u << std::size(species)) - 1;
constexpr int max_species = 5;
constexpr size_t asset_bytes = 4 + 2 * background_bytes +
    6 * (50 * 39 + 38 * 40 + 25 * 14 + 30 * 33);
constexpr size_t reef_fish_bytes = 4 + 6 * (62 * 28 + 42 * 28 + 24 * 18 + 36 * 24);

struct Rect {
    int x, y, right, bottom;
    bool operator==(const Rect &) const = default;
    constexpr bool empty() const { return right <= x || bottom <= y; }
    constexpr int size() const { return empty() ? 0 : (right - x) * (bottom - y); }
};
Rect intersect(Rect a, Rect b)
{
    return {std::max(a.x,b.x),std::max(a.y,b.y),std::min(a.right,b.right),std::min(a.bottom,b.bottom)};
}
Rect unite(Rect a, Rect b)
{
    if (a.empty()) return b;
    if (b.empty()) return a;
    return {std::min(a.x,b.x),std::min(a.y,b.y),std::max(a.right,b.right),std::max(a.bottom,b.bottom)};
}

// These crops use the original 160 by 160 artwork coordinates.
constexpr std::array grass_boxes{Rect{0,93,54,159}, Rect{119,99,160,160}};
constexpr size_t grass_header = 4 + 6 * sizeof(uint16_t);
constexpr size_t grass_cells = grass_boxes[0].size() + grass_boxes[1].size();
struct GrassRow {
    int first = 0, end = 0;
    std::array<int8_t, background_scale> offsets{};
};
struct GrassClump {
    std::array<GrassRow, background_width> rows{};
    int top = 0, bottom = 0;
};
// 3,856 bytes of CPU-only row metadata. Leave internal DMA memory available
// for the Bluetooth controller, including when the aquarium is not running.
EXT_RAM_BSS_ATTR std::array<GrassClump, grass_boxes.size()> grass_clumps{};
struct Bubble {
    int x, y, radius;
    Rect bounds() const { return {x-radius,y-radius,x+radius+1,y+radius+1}; }
    bool operator==(const Bubble &) const = default;
};
constexpr size_t bubble_count = 3;
constexpr int64_t food_us = 3400000, feed_cooldown_us = 5000000;
constexpr int food_x = width / 2;
constexpr int food_dx[] = {-91, 73, -25, 115, -124, 24, 0};

struct Fish {
    int kind;
    float x, y, home;
    int direction;
    float vx = 0, vy = 0;
    float target_x = 0, target_y = 0;
    float facing = float(direction);
    float burst = 0;
    int64_t bite_at = 0;
};
constexpr std::array initial{
    Fish{0,234,204,204,1}, Fish{1,315,315,315,-1},
    Fish{2,333,129,129,1}, Fish{2,372,156,156,1},
    Fish{2,402,120,120,1}, Fish{2,363,96,96,1}, Fish{3,123,153,153,1},
    Fish{4,144,111,111,1}, Fish{5,168,330,330,-1}, Fish{6,264,339,339,1},
    Fish{7,282,362,362,-1},
};
struct Pose {
    Rect area{};
    int image = 0;
    bool mirror = false;
    int origin_y = 0;
    int phase = 0;
    bool operator==(const Pose &) const = default;
};

struct LvglLock {
    const bool held = esp_lv_adapter_lock(1000) == ESP_OK;
    ~LvglLock() { if (held) esp_lv_adapter_unlock(); }
};

using Pixels = std::unique_ptr<uint16_t, decltype(&heap_caps_free)>;
using Assets = std::unique_ptr<uint8_t, decltype(&heap_caps_free)>;
struct CanvasBand {
    Pixels pixels{nullptr, heap_caps_free};
    lv_image_dsc_t image{};
};
struct Scene {
    lv_obj_t *surface = nullptr;
    lv_obj_t *canvas_view = nullptr;
    lv_timer_t *animation = nullptr, *behavior = nullptr;
    std::array<CanvasBand, canvas_bands> canvas{};
    Assets assets{nullptr, heap_caps_free};
    Assets reef_fish{nullptr, heap_caps_free};
    Assets grass{nullptr, heap_caps_free};
    std::array<Bubble, bubble_count> bubbles{};
    std::array<Rect, std::size(food_dx)> pellets{};
    std::array<Fish, initial.size()> fish = initial;
    Pixels motion_maps{nullptr, heap_caps_free};
    std::array<swim::Shape, initial.size()> shapes{};
    uint32_t turns = 0, evasions = 0;
    std::array<Pose, initial.size()> previous{};
    Rect previous_ripple{};
    int ripple_x = 0, ripple_y = 0;
    int64_t started = 0, last_motion = 0, ripple_at = 0;
    int64_t last_reef = 0, held_at = 0, scatter_until = 0;
    int64_t tap_at = 0;
    int tap_x = 0, tap_y = 0;
    uint32_t scattered = 0, follows = 0, bites = 0;
    unsigned eaten = 0;
    float tilt = 0;
    int sky = 0, surface_step = 0;
    Pixels lit{nullptr, heap_caps_free};
    uint32_t reef_frames = 0;
    int64_t food_at = 0, last_feed = 0;
    uint64_t painted_pixels = 0;
    uint32_t frames = 0, decisions = 0, last_paint_us = 0;
    uint32_t direct_rows = 0;
    uint32_t grass_moves = 0, bubble_moves = 0;
    uint32_t feed_count = 0;
    unsigned stock = original_stock;
    float grass_time = 0;
    bool night = false, dirty_all = true;
} scene;

bool stocked(int kind) { return (scene.stock & (1u << kind)) != 0; }
bool valid_stock(unsigned stock) { return stock <= all_stock && std::popcount(stock) <= max_species; }

uint16_t *row_pixels(int y)
{
    return scene.canvas[y / band_height].pixels.get() + (y % band_height) * width;
}

uint16_t blend(uint16_t below, uint16_t above, int alpha)
{
    if (alpha == 255) return above;
    if (alpha == 0) return below;
    const int inverse = 255 - alpha;
    return ((int((below >> 11) * inverse + (above >> 11) * alpha) / 255) << 11) |
           ((int(((below >> 5) & 63) * inverse + ((above >> 5) & 63) * alpha) / 255) << 5) |
           int(((below & 31) * inverse + (above & 31) * alpha) / 255);
}

void clean(bool deleting = false)
{
    if (scene.animation) lv_timer_delete(scene.animation);
    if (scene.behavior) lv_timer_delete(scene.behavior);
    scene.animation = scene.behavior = nullptr;
    scene.food_at = 0;
    scene.pellets = {};
    if (scene.surface && !deleting) lv_obj_add_flag(scene.surface, LV_OBJ_FLAG_HIDDEN);
    if (scene.canvas_view && !deleting) lv_obj_delete(scene.canvas_view);
    scene.canvas_view = nullptr;
    for (auto &band : scene.canvas) {
        if (band.pixels) lv_image_cache_drop(&band.image);
        band = {};
    }
    scene.assets.reset();
    scene.lit.reset();
    scene.held_at = 0;
    scene.shapes = {};
    scene.motion_maps.reset();
    scene.reef_fish.reset();
    scene.grass.reset();
}

Assets read_pack(const char *path, size_t bytes, const char *magic)
{
    Assets result{nullptr, heap_caps_free};
    const std::unique_ptr<FILE, decltype(&std::fclose)> file(std::fopen(path, "rb"), std::fclose);
    if (!file) return result;
    result.reset(static_cast<uint8_t *>(heap_caps_malloc(bytes, ram_caps)));
    if (!result || std::fread(result.get(), 1, bytes, file.get()) != bytes ||
        std::fgetc(file.get()) != EOF || std::memcmp(result.get(), magic, 4) != 0) result.reset();
    return result;
}

// A single opaque view lets LVGL skip everything behind the water, even
// when a refresh spans multiple PSRAM allocations. Later siblings (book,
// sheets, system dialogs) still draw normally over this layer.
void canvas_event(lv_event_t *event)
{
    const auto code = lv_event_get_code(event);
    if (code == LV_EVENT_COVER_CHECK) {
        // The base transparent container has already set NOT_COVER. The
        // public setter only raises the result (COVER is zero in LVGL 9).
        auto *check = static_cast<lv_cover_check_info_t *>(lv_event_get_param(event));
        if (check->res != LV_COVER_RES_MASKED) check->res = LV_COVER_RES_COVER;
        return;
    }
    if (code != LV_EVENT_DRAW_MAIN || !scene.canvas_view) return;
    auto *layer = lv_event_get_layer(event);
    auto *buf = layer->draw_buf;
    lv_area_t view{}, clip{};
    lv_obj_get_coords(scene.canvas_view, &view);
    const auto &limit = layer->_clip_area;
    clip = {std::max(view.x1, limit.x1), std::max(view.y1, limit.y1),
            std::min(view.x2, limit.x2), std::min(view.y2, limit.y2)};
    if (clip.x1 > clip.x2 || clip.y1 > clip.y2) return;
    if (buf && buf->data && !layer->parent && !layer->draw_task_head &&
        buf->header.cf == LV_COLOR_FORMAT_RGB565 && buf->header.stride == width * 2 &&
        clip.x1 == view.x1 && clip.x2 == view.x2 && clip.x1 == layer->buf_area.x1 &&
        clip.y1 >= layer->buf_area.y1 && clip.y2 <= layer->buf_area.y2 &&
        size_t(clip.y2 - layer->buf_area.y1 + 1) * width * 2 <= buf->data_size) {
        int y = clip.y1 - view.y1;
        const int end = clip.y2 - view.y1 + 1;
        auto *dst = buf->data + (clip.y1 - layer->buf_area.y1) * width * 2;
        while (y < end) {
            const int count = std::min(end - y, band_height - y % band_height);
            std::memcpy(dst, row_pixels(y), count * width * 2);
            dst += count * width * 2;
            y += count;
            scene.direct_rows += count;
        }
        return;
    }
    // Transitions, partial clips and off-screen snapshots use LVGL's normal
    // draw queue so transforms and blending remain in the right order.
    lv_draw_image_dsc_t dsc;
    lv_draw_image_dsc_init(&dsc);
    for (int i = 0; i < canvas_bands; ++i) {
        const int y = view.y1 + i * band_height;
        if (y > clip.y2 || y + band_height <= clip.y1) continue;
        const lv_area_t dest{view.x1, y, view.x2, y + band_height - 1};
        dsc.src = &scene.canvas[i].image;
        lv_draw_image(layer, &dsc, &dest);
    }
}

bool build_canvas()
{
    for (int i = 0; i < canvas_bands; ++i) {
        auto &band = scene.canvas[i];
        if (heap_caps_get_largest_free_block(ram_caps) < band_bytes) lv_image_cache_drop(nullptr);
        band.pixels.reset(static_cast<uint16_t *>(heap_caps_malloc(band_bytes, ram_caps)));
        if (!band.pixels) return false;
        band.image.header.magic = LV_IMAGE_HEADER_MAGIC;
        band.image.header.cf = LV_COLOR_FORMAT_RGB565;
        band.image.header.w = width;
        band.image.header.h = band_height;
        band.image.header.stride = width * 2;
        band.image.data_size = band_bytes;
        band.image.data = reinterpret_cast<const uint8_t *>(band.pixels.get());
    }
    scene.canvas_view = lv_obj_create(scene.surface);
    if (!scene.canvas_view) return false;
    lv_obj_remove_style_all(scene.canvas_view);
    lv_obj_set_size(scene.canvas_view, width, height);
    lv_obj_remove_flag(scene.canvas_view, LV_OBJ_FLAG_CLICKABLE);
    lv_obj_remove_flag(scene.canvas_view, LV_OBJ_FLAG_SCROLLABLE);
    lv_obj_add_event_cb(scene.canvas_view, canvas_event, LV_EVENT_COVER_CHECK, nullptr);
    lv_obj_add_event_cb(scene.canvas_view, canvas_event, LV_EVENT_DRAW_MAIN, nullptr);
    return true;
}

Assets read_grass()
{
    Assets result{nullptr, heap_caps_free};
    const std::unique_ptr<FILE, decltype(&std::fclose)> file(std::fopen(grass_path, "rb"), std::fclose);
    if (!file || std::fseek(file.get(), 0, SEEK_END) != 0) return result;
    const auto bytes = std::ftell(file.get());
    if (bytes < long(grass_header + grass_cells) || bytes > long(grass_header + grass_cells * 5) ||
        std::fseek(file.get(), 0, SEEK_SET) != 0) return result;
    result.reset(static_cast<uint8_t *>(heap_caps_malloc(bytes, ram_caps)));
    if (!result || std::fread(result.get(), 1, bytes, file.get()) != size_t(bytes) ||
        std::memcmp(result.get(), "AQG1", 4) != 0) return Assets{nullptr, heap_caps_free};
    const auto *mask = result.get() + grass_header;
    const auto ink = std::count_if(mask, mask + grass_cells, [](uint8_t value) { return value != 0; });
    if (!ink || bytes != long(grass_header + grass_cells + ink * 4) ||
        std::any_of(mask, mask + grass_cells, [](uint8_t value) { return value > 3; })) {
        result.reset();
    }
    return result;
}

void mount_grass()
{
    grass_clumps = {};
    if (!scene.grass) return;
    const auto *mask = scene.grass.get() + grass_header;
    const auto *underpaint = mask + grass_cells;
    auto *day = scene.assets.get() + 4;
    for (size_t group = 0; group < grass_boxes.size(); ++group) {
        const auto box = grass_boxes[group];
        auto &clump = grass_clumps[group];
        clump.top = height;
        for (int y = box.y; y < box.bottom; ++y) {
            auto &row = clump.rows[y];
            row.first = box.right;
            for (int x = box.x; x < box.right; ++x) {
                if (!*mask++) continue;
                row.first = std::min(row.first, x);
                row.end = x + 1;
                auto *base = day + (y * background_width + x) * 2;
                std::memcpy(base, underpaint, 2);
                std::memcpy(base + background_bytes, underpaint + 2, 2);
                underpaint += 4;
            }
            if (row.first < row.end) {
                clump.top = std::min(clump.top, y * background_scale);
                clump.bottom = (y + 1) * background_scale;
            }
        }
    }
}

Rect move_grass(size_t group, float sway)
{
    auto &clump = grass_clumps[group];
    if (clump.top >= clump.bottom) return {};
    // The crop also contains empty pixels. Anchor and bend the plant itself.
    const int root = std::max(clump.top + 1, clump.bottom - 16);
    const float inverse_height = 1.f / (root - clump.top);
    Rect changed{};
    for (int y = clump.top; y < root; ++y) {
        auto &row = clump.rows[y / background_scale];
        if (row.first >= row.end) continue;
        const float rise = (root - y) * inverse_height;
        const int offset = std::lround(sway * rise * rise * (1.6f - .6f * rise));
        auto &previous = row.offsets[y % background_scale];
        if (offset == previous) continue;
        changed = unite(changed, {row.first * background_scale + std::min(offset, int(previous)), y,
                                  row.end * background_scale + std::max(offset, int(previous)), y + 1});
        previous = offset;
    }
    return changed;
}

bool foreground()
{
    return scene.surface && brookesia_board_aquarium_visible() && !brookesia_board_screen_asleep();
}

float left_edge(size_t i, const Species &spec)
{
    return i == 2 ? 102 : spec.w * spec.scale * .5f + 7;
}

// Follow only a press that began in the water. Read the local LVGL point
// on behavior ticks so dragging never floods the JS bridge with positions.
void follow(int64_t now)
{
    if (!scene.held_at || now - scene.held_at < 300000) return;
    for (auto *dev = lv_indev_get_next(nullptr); dev; dev = lv_indev_get_next(dev)) {
        if (lv_indev_get_type(dev) != LV_INDEV_TYPE_POINTER ||
            lv_indev_get_state(dev) != LV_INDEV_STATE_PRESSED) continue;
        lv_point_t point{};
        lv_indev_get_point(dev, &point);
        if (point.y >= 440) break;
        scene.ripple_x = std::clamp(int(point.x), 12, 468);
        scene.ripple_y = std::clamp(int(point.y), 20, 412);
        if (!scene.ripple_at || now - scene.ripple_at > 650000) scene.ripple_at = now;
        ++scene.follows;
        return;
    }
    scene.held_at = 0;
}

float mouth_x(const Fish &fish)
{
    const auto &s = species[fish.kind];
    return fish.x + fish.facing * s.w * s.scale * .38f;
}

void decide(int64_t now)
{
    const float t = (now - scene.started) * .000001f;
    follow(now);
    const bool startled = now < scene.scatter_until;
    const bool attract = scene.ripple_at && now - scene.ripple_at < 3100000;
    const bool feeding = scene.food_at && now - scene.food_at < food_us;
    const Fish leader = scene.fish[2], shark = scene.fish[7];
    unsigned pursued = 0;
    constexpr float school_y[] = {27, -10, -34};
    for (size_t i = 0; i < scene.fish.size(); ++i) {
        auto &fish = scene.fish[i];
        if (!stocked(fish.kind)) continue;
        const auto &spec = species[fish.kind];
        if (fish.kind == 3) {
            fish.target_x = std::sin(t * .34f + .6f) * 6;
            fish.target_y = (fish.home + std::sin(t * .66f) * 27 - fish.y) * 1.4f;
            continue;
        }
        // Start braking before the bezel. The projected pose follows the turn
        // over several frames rather than flipping at the edge.
        const float side = left_edge(i, spec) + (fish.kind == 4 ? 15 : 9);
        if (fish.x <= side) fish.direction = 1;
        if (fish.x >= width - side) fish.direction = -1;
        float speed = spec.speed * (1.f + .14f * std::sin(t * .83f + i));
        float next_y = fish.home + std::sin(t * (fish.kind == 1 ? .59f : .83f) + i) * (scene.night ? 11 : 23);
        if (fish.kind == 7) {
            // Alternating paddle and glide, with a slow trip to the surface.
            speed *= .9f + .36f * std::sin(t * 4.45f);
            const float cycle = std::fmod(t, 58.f);
            const float rise = std::clamp(std::min(cycle - 22.f, 44.f - cycle) * .1f, 0.f, 1.f);
            next_y += (61 - next_y) * (rise * rise * (3.f - 2.f * rise));
        } else if (fish.kind == 5) {
            next_y = 292 + std::sin(t * .42f) * 48;
        } else if (fish.kind == 4) {
            next_y = 121 + std::sin(t * .38f) * 39;
            speed += 17.f * std::max(0.f, std::sin(t * .68f));
        }
        float vx = fish.direction * speed;
        if (fish.kind == 2 && i > 2) {
            const float gap = 19 + 3 * std::sin(t * .78f);
            const float target = leader.x - leader.facing * float(i - 2) * gap;
            vx = std::clamp(leader.vx + (target - fish.x) * .95f, -55.f, 55.f);
            next_y = leader.y + school_y[i - 3] + std::sin(t + i) * 7;
        }
        const float dx = scene.ripple_x - fish.x, dy = scene.ripple_y - fish.y;
        // Give each swimmer a different nearby pellet. When none is in
        // reach, keep its normal route instead of piling up at the center.
        int target = -1;
        if (feeding) {
            float best = 310.f;
            const float nose = mouth_x(fish);
            for (size_t j = 0; j < scene.pellets.size(); ++j) {
                const auto &p = scene.pellets[j];
                if (p.empty() || (pursued & (1u << j))) continue;
                const float distance = std::abs(nose - p.x) + .75f * std::abs(fish.y - p.y);
                if (distance < best) { target = int(j); best = distance; }
            }
        }
        if (target >= 0) {
            const auto &pellet = scene.pellets[target];
            pursued |= 1u << target;
            const float distance = pellet.x + 1 - fish.x;
            const float facing = std::abs(distance) > 10 ? (distance > 0 ? 1.f : -1.f) : fish.facing;
            vx = std::clamp((distance - facing * spec.w * spec.scale * .36f) * 2.8f, -105.f, 105.f);
            if (std::abs(distance) < spec.w * spec.scale * .36f) vx = facing * 3;
            next_y = pellet.y + 15;
        } else if (startled && dx * dx + dy * dy < 220 * 220) {
            vx = dx > 0 ? -92 : 92;
            next_y = fish.kind == 6 ? 348 : fish.y + (dy > 0 ? -65 : 65);
            fish.burst = t + .35f;
        } else if (fish.kind == 6) {
            const float reef_x = 270 + std::sin(t * .48f) * 60;
            vx = std::clamp((reef_x - fish.x) * 1.6f, -spec.speed, spec.speed);
            next_y = fish.home + std::sin(t * 1.55f) * 12;
        } else if (attract && dx * dx + dy * dy < 315 * 315) {
            if (fish.kind != 1) {
                const float offset = fish.kind == 2 ? (int(i) - 3) * 21 : -27;
                vx = std::clamp((dx + offset) * 1.6f, -88.f, 88.f);
                next_y = scene.ripple_y + (fish.kind == 2 ? (int(i) - 3) * 19 : 11);
            } else if (std::abs(dx) < 110) {
                vx = dx > 0 ? -36 : 36;
                next_y = 345;
            }
        }
        if (fish.kind == 2 && target < 0 && !startled) {
            // Short-range spacing keeps the followers from stacking up on turns.
            for (size_t j = 2; j < 6; ++j) {
                if (i == j) continue;
                const auto &other = scene.fish[j];
                const float sx = fish.x - other.x, sy = fish.y - other.y;
                if (std::abs(sx) < 37 && std::abs(sy) < 20) {
                    vx += sx > 0 ? 13 : -13;
                    next_y += sy > 0 ? 14 : -14;
                }
            }
            const float sx = fish.x - (shark.x + shark.vx * .45f), sy = fish.y - shark.y;
            if (stocked(4) && std::abs(sx) < 142 && std::abs(sy) < 77) {
                // Pick the open side of the shark and regroup after it passes.
                if (fish.burst <= t) ++scene.evasions;
                fish.burst = t + .75f;
                // Continue the escape when passing the nose so the fish
                // do not alternate direction on consecutive decisions.
                vx = std::abs(sx) < 15 ? (fish.vx > 0 ? 72 : -72) : (sx > 0 ? 80 : -80);
                next_y = shark.y + (shark.y > 160 && sy < 0 ? -91 : 91) + float(i - 2) * 6;
            }
        }
        // Leave the broad shark in the upper lane when it crosses a
        // goldfish, including during feeding. Ease out once they separate.
        if (fish.kind == 0 && stocked(4) && std::abs(fish.x - shark.x) < 188) {
            next_y = std::max(next_y, shark.y + 83.f);
        }
        if (fish.kind == 4 && stocked(0) && std::abs(fish.x - scene.fish[0].x) < 188) {
            next_y = std::min(next_y, std::min(140.f, scene.fish[0].y - 83.f));
        }
        const float limit = feeding || fish.burst > t ? 94.f : 45.f;
        if (fish.x <= left_edge(i, spec) + 1 && vx < 0) vx = 8;
        if (fish.x >= width - left_edge(i, spec) - 1 && vx > 0) vx = -8;
        fish.target_x = vx;
        fish.target_y = std::clamp((next_y - fish.y) * 1.55f, -limit, limit);
    }
    ++scene.decisions;
}

void behavior_tick(lv_timer_t *)
{
    if (foreground()) decide(esp_timer_get_time());
}

const uint8_t *sprite_data(int kind, int frame)
{
    const int first = kind < 4 ? 0 : 4;
    const auto *pixels = first == 0 ? scene.assets.get() + 4 + 2 * background_bytes : scene.reef_fish.get() + 4;
    for (int i = first; i < kind; ++i) pixels += species[i].w * species[i].h * 6;
    return pixels + frame * species[kind].w * species[kind].h * 3;
}

// Keep short, scaled pixel runs inline. In the size-optimised firmware,
// std::fill for a 2-3 pixel span otherwise adds a call per sprite texel.
inline __attribute__((always_inline)) void short_run(uint16_t *dst, int n, uint16_t pixel)
{
    dst[0] = pixel;
    if (n > 1) dst[1] = pixel;
    if (n > 2) dst[2] = pixel;
}

__attribute__((optimize("O3"))) void draw_sprite(Rect dirty, const Pose &pose, size_t index)
{
    const Rect area = intersect(dirty, pose.area);
    if (area.empty()) return;
    const int kind = scene.fish[index].kind;
    const auto &shape = scene.shapes[index];
    const auto &spec = species[kind];
    const int projected = shape.map ? shape.width : spec.w;
    const auto *source = reinterpret_cast<const uint16_t *>(sprite_data(kind, pose.image));
    const auto *alpha = reinterpret_cast<const uint8_t *>(source + spec.w * spec.h);
    for (int y = area.y; y < area.bottom; ++y) {
        const int base = (y - pose.origin_y) / spec.scale * projected;
        auto *dst = row_pixels(y);
        const int u = (area.x - pose.area.x) / spec.scale;
        int at = base + (pose.mirror ? projected - 1 - u : u);
        int next = pose.area.x + (u + 1) * spec.scale;
        for (int x = area.x; x < area.right; next += spec.scale, at += pose.mirror ? -1 : 1) {
            const int end = std::min(area.right, next);
            const int sample = shape.map ? int(shape.map[at]) - 1 : at;
            const auto opacity = sample < 0 ? 0 : alpha[sample];
            if (kind == 3 && scene.night && opacity && y - pose.origin_y < spec.h * spec.scale / 2) {
                const auto glow = blend(source[sample], 0xAFFF, 52 + 16 * swim::wave[pose.phase]);
                for (int col = x; col < end; ++col) dst[col] = blend(dst[col], glow, opacity);
                x = end;
                continue;
            }
            if (opacity == 255) short_run(dst + x, end - x, source[sample]);
            else if (opacity) {
                for (int col = x; col < end; ++col) dst[col] = blend(dst[col], source[sample], opacity);
            }
            x = end;
        }
    }
}

void draw_ring(Rect dirty, int x, int y, int radius, uint16_t color, int stroke = 2)
{
    const Rect area = intersect(dirty, {x-radius,y-radius,x+radius+1,y+radius+1});
    const int inner = (radius - stroke) * (radius - stroke), outer = radius * radius;
    for (int row = area.y; row < area.bottom; ++row) {
        const int dy = (row - y) * (row - y);
        auto *dst = row_pixels(row);
        for (int col = area.x; col < area.right; ++col) {
            const int distance = (col - x) * (col - x) + dy;
            if (distance >= inner && distance <= outer) dst[col] = color;
        }
    }
}

__attribute__((optimize("O3"))) void draw_grass(Rect dirty)
{
    if (!scene.grass) return;
    const auto *palette = reinterpret_cast<const uint16_t *>(scene.grass.get() + 4) + (scene.night ? 3 : 0);
    const auto *mask = scene.grass.get() + grass_header;
    for (size_t group = 0; group < grass_boxes.size(); ++group) {
        const auto box = grass_boxes[group];
        const auto &clump = grass_clumps[group];
        const int stride = box.right - box.x;
        for (int y = std::max(dirty.y, clump.top); y < std::min(dirty.bottom, clump.bottom); ++y) {
            const int source_y = y / background_scale;
            const auto &row = clump.rows[source_y];
            const int offset = row.offsets[y % background_scale];
            const int left = std::max(dirty.x, row.first * background_scale + offset);
            const int right = std::min(dirty.right, row.end * background_scale + offset);
            const auto *src = mask + (source_y - box.y) * stride;
            auto *dst = row_pixels(y);
            int source_x = (left - offset) / background_scale;
            int next = (source_x + 1) * background_scale + offset;
            for (int x = left; x < right; ++source_x, next += background_scale) {
                const int end = std::min(right, next);
                const auto ink = src[source_x - box.x];
                if (ink) short_run(dst + x, end - x, palette[ink - 1]);
                x = end;
            }
        }
        mask += box.size();
    }
}

// Tint the small source once per weather change. Normal animation reuses it
// without per-frame full-screen color processing.
void prepare_sky()
{
    if (scene.night || scene.sky == 0) {
        scene.lit.reset();
        return;
    }
    if (!scene.lit && heap_caps_get_largest_free_block(ram_caps) >= background_bytes) {
        scene.lit.reset(static_cast<uint16_t *>(heap_caps_malloc(background_bytes, ram_caps)));
    }
    if (!scene.lit) return;
    const auto *day = reinterpret_cast<const uint16_t *>(scene.assets.get() + 4);
    for (int y = 0; y < background_width; ++y) {
        for (int x = 0; x < background_width; ++x) {
            const int pos = y * background_width + x;
            const int beam = (x + y / 3) % 46;
            uint16_t ink = 0xCFFF;
            int opacity = std::max(0, 68 - y / 2) * std::max(0, 10 - std::abs(beam - 12)) / 12;
            if (scene.sky == 2 || scene.sky == 3) {
                ink = scene.sky == 2 ? 0x340E : 0x1171;
                opacity = scene.sky == 2 ? 47 : 54;
            } else if (scene.sky == 4) {
                ink = 0xFC48;
                opacity = std::max(0, 130 - 2 * y);
            }
            scene.lit.get()[pos] = blend(day[pos], ink, opacity);
        }
    }
}

constexpr Rect surface_strip{95, 16, 462, 46};
void draw_surface(Rect dirty)
{
    const auto area = intersect(dirty, surface_strip);
    if (area.empty()) return;
    const bool rain = scene.sky == 3;
    if (!rain && (scene.night || (scene.sky != 1 && scene.sky != 4))) return;
    const int count = rain ? 7 : 5;
    for (int i = 0; i < count; ++i) {
        const int phase = (scene.surface_step + i * 5) % 12;
        const int x = 112 + i * (rain ? 53 : 76) + (rain ? 0 : phase * 2);
        const int y = 21 + (i * 13) % 20;
        const int radius = rain ? 2 + phase : 2 + (phase <= 6 ? phase : 12 - phase);
        const int strength = rain ? 150 - 11 * phase : 24 * (phase <= 6 ? phase : 12 - phase);
        for (int dx = -radius; dx <= radius; ++dx) {
            const int py = y + (rain && std::abs(dx) < radius / 2 ? 2 : 0);
            if (x + dx < area.x || x + dx >= area.right || py < area.y || py >= area.bottom) continue;
            auto &pixel = row_pixels(py)[x + dx];
            pixel = blend(pixel, scene.sky == 4 ? 0xFF75 : 0xCFFF, strength);
        }
    }
}

__attribute__((optimize("O3"))) void repaint(Rect dirty, const std::array<Pose, initial.size()> &poses, int ripple_radius)
{
    constexpr Rect screen{0,0,width,height};
    dirty = intersect(dirty, screen);
    if (dirty.empty()) return;
    const auto *background = reinterpret_cast<const uint16_t *>(scene.assets.get() + 4 +
        (scene.night ? background_bytes : 0));
    if (!scene.night && scene.lit) background = scene.lit.get();
    for (int y = dirty.y; y < dirty.bottom;) {
        const auto *src = background + y / background_scale * background_width;
        auto *dst = row_pixels(y);
        int x = dirty.x;
        while (x < dirty.right && x % 3) { dst[x] = src[x / 3]; ++x; }
        for (; x + 3 <= dirty.right; x += 3) short_run(dst + x, 3, src[x / 3]);
        for (; x < dirty.right; ++x) dst[x] = src[x / 3];
        // All three display rows of a source pixel have the same background.
        // Copy before any sprites, bubbles or grass are composited.
        ++y;
        while (y < dirty.bottom && y % background_scale) {
            std::memcpy(row_pixels(y) + dirty.x, dst + dirty.x, (dirty.right - dirty.x) * sizeof(*dst));
            ++y;
        }
    }
    draw_surface(dirty);
    for (const auto &bubble : scene.bubbles) {
        const auto color = scene.night ? 0x4BD0 : 0x7DF5;
        draw_ring(dirty, bubble.x, bubble.y, bubble.radius, color, 1);
    }
    for (const auto &pellet : scene.pellets) {
        const auto area = intersect(pellet, dirty);
        if (area.empty()) continue;
        for (int y = area.y; y < area.bottom; ++y) {
            std::fill(row_pixels(y) + area.x, row_pixels(y) + area.right,
                      scene.night ? uint16_t{0xD64F} : uint16_t{0xFE37});
        }
    }
    if (ripple_radius) draw_ring(dirty, scene.ripple_x, scene.ripple_y, ripple_radius, 0xA75B);
    for (size_t i = 0; i < poses.size(); ++i) draw_sprite(dirty, poses[i], i);
    draw_grass(dirty);
    scene.painted_pixels += uint32_t((dirty.right - dirty.x) * (dirty.bottom - dirty.y));
}

// The CO5300 accepts aligned row pairs. Send LVGL the union of vertical
// spans once, leaving the actual compositing clipped in both dimensions.
template<size_t N> void invalidate_rows(std::array<Rect, N> &dirty)
{
    lv_area_t canvas{};
    lv_obj_get_coords(scene.surface, &canvas);
    std::sort(dirty.begin(), dirty.end(), [](const Rect &a,const Rect &b) { return a.y < b.y; });
    int top = height, end = 0;
    auto submit = [&]() {
        if (top >= end) return;
        const lv_area_t area{canvas.x1, canvas.y1 + top, canvas.x1 + width - 1, canvas.y1 + end - 1};
        lv_obj_invalidate_area(scene.surface, &area);
    };
    for (const Rect &r : dirty) {
        if (r.empty() || r.bottom <= 0 || r.y >= height) continue;
        const int from = std::max(0,r.y) & ~1;
        if (from > end + 2) { submit(); top = height; }
        top = std::min(top,from);
        end = std::max(end, std::min(height,r.bottom + 1) & ~1);
    }
    submit();
}

void animate(int64_t now)
{
    const float pace = scene.night ? .57f : 1.f;
    const float elapsed = std::clamp((now - scene.last_motion) * .000001f, 0.f, .14f);
    const float delta = elapsed * pace;
    scene.last_motion = now;
    const auto elapsed_ms = (now - scene.started) / 1000;
    // Keep fast swimmers responsive. At rest the slower reef inhabitants
    // travel only 1-2 pixels per 100 ms. Align their redraw with the plants
    // and bubbles so the lower half can stay untouched between those frames.
    const bool reef = scene.dirty_all || now - scene.last_reef >= 96000;
    if (reef) {
        scene.last_reef = now;
        ++scene.reef_frames;
    }
    std::array<Pose, initial.size()> poses{};
    std::array<Rect, initial.size() + 3 + 2 * bubble_count + grass_boxes.size()> dirty{};
    const int step = int(elapsed_ms / 235 % 12);
    if (step != scene.surface_step && (scene.sky == 3 || (!scene.night && (scene.sky == 1 || scene.sky == 4)))) {
        scene.surface_step = step;
        dirty[dirty.size() - 2] = surface_strip;
    }
    for (size_t i = 0; i < scene.fish.size(); ++i) {
        auto &fish = scene.fish[i];
        if (!stocked(fish.kind)) {
            dirty[i] = scene.previous[i].area;
            continue;
        }
        const auto &spec = species[fish.kind];
        const float edge = left_edge(i, spec);
        const float acceleration = fish.kind == 2 ? 300.f : fish.kind == 4 ? 115.f : 135.f;
        fish.vx = swim::approach(fish.vx, fish.target_x, acceleration * elapsed);
        fish.vy = swim::approach(fish.vy, fish.target_y, 112.f * elapsed);
        fish.x = std::clamp(fish.x + fish.vx * delta, edge, width - edge);
        fish.y = std::clamp(fish.y + fish.vy * delta, spec.top, spec.bottom);
        const bool old_left = fish.facing < 0;
        const bool left = std::abs(fish.target_x) > 5 ? fish.target_x < 0 : old_left;
        if (fish.kind != 3)
            fish.facing = swim::approach(fish.facing, left ? -1.f : 1.f, elapsed * (fish.kind == 2 ? 6.f : 3.3f));
        if (old_left != (fish.facing < 0)) ++scene.turns;
        if (!reef && !scene.previous[i].area.empty() && spec.speed <= 24 &&
            std::abs(fish.vx) < 30 && std::abs(fish.vy) < 30 && std::abs(fish.facing) == 1) {
            poses[i] = scene.previous[i];
            continue;
        }
        auto &shape = scene.shapes[i];
        const int projected = shape.map ? std::lround(spec.w * (.46f + .54f * std::abs(fish.facing))) : spec.w;
        const int pad = shape.map ? swim::padding : 0;
        const int w = projected * spec.scale, h = (spec.h + 2 * pad) * spec.scale;
        const int x = std::lround(fish.x - w * .5f);
        const int y = std::lround(fish.y - h * .5f - (1 - std::abs(fish.facing)) * 5);
        const int phase = int((elapsed_ms + i * 73) / (swim::period_ms[fish.kind] * (scene.night ? 14 : 10) / 10) % swim::phases);
        const int image = phase / 3;
        const auto *alpha = sprite_data(fish.kind, image) + spec.w * spec.h * 2;
        swim::pose(shape, fish.kind, spec.w, spec.h, projected, phase, alpha);
        const int top = shape.map ? y + shape.first * spec.scale : y;
        const int bottom = shape.map ? y + shape.end * spec.scale : y + h;
        poses[i] = {{x,top,x+w,bottom}, image, fish.facing < 0, y, phase};
        if (poses[i] != scene.previous[i]) dirty[i] = unite(poses[i].area, scene.previous[i].area);
    }
    const auto ripple_age = scene.ripple_at ? now - scene.ripple_at : 680000;
    const int radius = ripple_age < 680000 ? 8 + int(ripple_age / 18000) : 0;
    const Rect ripple = radius ? Rect{scene.ripple_x-radius,scene.ripple_y-radius,
                                     scene.ripple_x+radius+1,scene.ripple_y+radius+1} : Rect{};
    size_t next = initial.size();
    if (scene.previous_ripple != ripple) dirty[next] = unite(scene.previous_ripple, ripple);
    ++next;
    const float t = elapsed_ms * .001f;
    const float roll = std::clamp(brookesia_board_water_roll_mg() * .001f, -.55f, .55f);
    scene.tilt += (roll - scene.tilt) * std::min(1.f, elapsed * 3.f);
    bool bubbles_moved = false;
    for (size_t i = 0; reef && i < scene.bubbles.size(); ++i) {
        const int rise = int((elapsed_ms / (43 + i * 9) + i * 83) % 304);
        const int drift = std::lround(5 * std::sin(t * .9f + i * 1.7f) - scene.tilt * rise * .32f);
        const Bubble bubble{397 + int(i) * 8 + drift, 396 - rise, 2 + int(i % 2)};
        const auto old = scene.bubbles[i];
        if (bubble != old) {
            dirty[next] = bubble.bounds();
            if (old.radius) dirty[next + 1] = old.bounds();
            bubbles_moved = true;
        }
        scene.bubbles[i] = bubble;
        next += 2;
    }
    scene.bubble_moves += bubbles_moved;
    if (scene.grass) scene.grass_time += std::min(elapsed, .115f);
    if (scene.grass && reef) {
        // Water movement keeps the same pace after dark. Cap the step after a slow refresh or screen wake.
        dirty[next] = move_grass(0, 22.f * std::sin(scene.grass_time * .96f));
        // The right tip starts next to the bezel, so most of its swing is inward.
        dirty[next + 1] = move_grass(1, -18.f + 26.f * std::sin(scene.grass_time * .8f - .45f));
        scene.grass_moves += !dirty[next].empty() || !dirty[next + 1].empty();
    }
    const auto age = now - scene.food_at;
    for (size_t i = 0; i < scene.pellets.size(); ++i) {
        Rect pellet{};
        const auto delay = int64_t(i) * 120000;
        if (scene.food_at && !(scene.eaten & (1u << i)) && age >= delay && age < food_us - delay) {
            const float fall = (age - delay) * .000001f;
            const int x = food_x + food_dx[i] + int(std::sin(fall * 4 + i) * 5);
            const int y = 62 + int(fall * (44 + i * 2));
            pellet = {x, y, x + 4, y + 4};
            for (auto &fish : scene.fish) {
                if (!stocked(fish.kind) || fish.kind == 3 || now - fish.bite_at < 210000) continue;
                const float dx = mouth_x(fish) - (x + 1), dy = fish.y - (y + 1);
                const float reach = fish.kind == 2 || fish.kind == 6 ? 12.f : 18.f;
                if (dx * dx + dy * dy > reach * reach) continue;
                fish.bite_at = now;
                scene.eaten |= 1u << i;
                ++scene.bites;
                pellet = {};
                break;
            }
        }
        if (pellet != scene.pellets[i]) dirty.back() = unite(dirty.back(), unite(pellet, scene.pellets[i]));
        scene.pellets[i] = pellet;
    }
    if (scene.dirty_all) {
        repaint({0,0,width,height}, poses, radius);
        lv_obj_invalidate(scene.surface);
        scene.dirty_all = false;
    } else {
        if (std::all_of(dirty.begin(), dirty.end(), [](Rect r){ return r.empty(); })) return;
        for (size_t i = 0; i < dirty.size(); ++i) {
            auto &rect = dirty[i];
            if (rect.empty()) continue;
            for (size_t j = i + 1; j < dirty.size(); ++j) {
                if (intersect(rect, dirty[j]).empty()) continue;
                const auto combined = unite(rect, dirty[j]);
                if (combined.size() <= rect.size() + dirty[j].size()) {
                    rect = combined;
                    dirty[j] = {};
                }
            }
            repaint(rect, poses, radius);
        }
        invalidate_rows(dirty);
    }
    scene.previous = poses;
    scene.previous_ripple = ripple;
    scene.last_paint_us = esp_timer_get_time() - now;
    ++scene.frames;
}

void animation_tick(lv_timer_t *)
{
    if (foreground()) animate(esp_timer_get_time());
}
}

extern "C" bool brookesia_board_attach_native_frame(const char *name, lv_obj_t *surface)
{
    if (std::strcmp(name, "local.aquarium.surface") != 0) return false;
    if (scene.surface == surface) return true;
    if (scene.surface) clean();
    scene.surface = surface;
    lv_obj_add_event_cb(surface, [](lv_event_t *event) {
        if (lv_event_get_target(event) != scene.surface) return;
        clean(true);
        scene.surface = nullptr;
    }, LV_EVENT_DELETE, nullptr);
    return true;
}

namespace aquarium {
bool start(bool night, int stock)
{
    auto assets = read_pack(asset_path, asset_bytes, "AQF1");
    if (!assets) return false;
    auto reef_fish = read_pack(reef_fish_path, reef_fish_bytes, "AQX1");
    if (stock >= 0 && (!reef_fish || !valid_stock(unsigned(stock)))) return false;
    auto grass = read_grass();
    LvglLock lock;
    if (!lock.held || !scene.surface) return false;
    clean();
    if (!build_canvas()) {
        clean();
        return false;
    }
    scene.assets = std::move(assets);
    scene.reef_fish = std::move(reef_fish);
    scene.grass = std::move(grass);
    mount_grass();
    scene.fish = initial;
    size_t cells = 0;
    for (const auto &fish : initial) {
        const auto &s = species[fish.kind];
        cells += s.w * (s.h + 2 * swim::padding);
    }
    if (heap_caps_get_largest_free_block(ram_caps) >= cells * sizeof(uint16_t)) {
        scene.motion_maps.reset(static_cast<uint16_t *>(heap_caps_malloc(cells * sizeof(uint16_t), ram_caps)));
        auto *next = scene.motion_maps.get();
        if (next) for (size_t i = 0; i < initial.size(); ++i) {
            const auto &s = species[initial[i].kind];
            scene.shapes[i].map = next;
            next += s.w * (s.h + 2 * swim::padding);
        }
    }
    scene.turns = scene.evasions = scene.reef_frames = 0;
    scene.tap_at = scene.scatter_until = scene.held_at = 0;
    scene.sky = scene.surface_step = 0;
    scene.scattered = scene.follows = scene.bites = scene.eaten = 0;
    scene.tilt = 0;
    scene.last_reef = 0;
    scene.stock = stock < 0 ? original_stock : unsigned(stock);
    scene.previous = {};
    for (size_t i = 0; i < scene.fish.size(); ++i) scene.previous[i].mirror = scene.fish[i].direction < 0;
    scene.night = night;
    scene.dirty_all = true;
    scene.previous_ripple = {};
    scene.bubbles = {};
    scene.ripple_at = 0;
    scene.started = scene.last_motion = esp_timer_get_time();
    scene.frames = scene.decisions = scene.last_paint_us = scene.direct_rows = 0;
    scene.grass_moves = scene.bubble_moves = 0;
    scene.grass_time = 0;
    scene.painted_pixels = 0;
    decide(scene.started);
    animate(scene.started);
    scene.animation = lv_timer_create(animation_tick, animation_ms, nullptr);
    scene.behavior = lv_timer_create(behavior_tick, behavior_ms, nullptr);
    if (scene.animation && scene.behavior) {
        lv_obj_remove_flag(scene.surface, LV_OBJ_FLAG_HIDDEN);
        return true;
    }
    clean();
    return false;
}

bool choose_stock(unsigned stock)
{
    LvglLock lock;
    if (!lock.held || !scene.animation || !valid_stock(stock) || (!scene.reef_fish && (stock & ~original_stock)))
        return false;
    if (stock == scene.stock) return true;
    for (size_t i = 0; i < scene.fish.size(); ++i) {
        if ((stock & (1u << initial[i].kind)) && !stocked(initial[i].kind)) scene.fish[i] = initial[i];
    }
    scene.stock = stock;
    lv_timer_ready(scene.behavior);
    lv_timer_ready(scene.animation);
    return true;
}

bool stop()
{
    LvglLock lock;
    if (!lock.held) return false;
    clean();
    return true;
}

bool light(bool night)
{
    LvglLock lock;
    if (!lock.held || !scene.animation) return false;
    scene.night = night;
    prepare_sky();
    scene.dirty_all = true;
    return true;
}

bool sky(int value)
{
    LvglLock lock;
    if (!lock.held || !scene.animation || value < 0 || value > 4) return false;
    if (scene.sky != value) {
        scene.sky = value;
        prepare_sky();
        scene.dirty_all = true;
    }
    return true;
}

bool hold(bool down)
{
    LvglLock lock;
    if (!lock.held || !foreground() || !scene.animation) return false;
    scene.held_at = down ? esp_timer_get_time() : 0;
    return true;
}

const char *tap(int x, int y)
{
    LvglLock lock;
    if (!lock.held || !foreground() || !scene.animation) return nullptr;
    // Hit-test the displayed sprite front to back, including a compressed
    // turn and the transparent gaps between tails and fins.
    for (size_t i = scene.fish.size(); i-- > 0;) {
        const auto &fish = scene.fish[i];
        if (!stocked(fish.kind)) continue;
        const auto &p = scene.previous[i];
        if (x < p.area.x || x >= p.area.right || y < p.area.y || y >= p.area.bottom) continue;
        const auto &s = species[fish.kind];
        const auto &shape = scene.shapes[i];
        const int w = shape.map ? shape.width : s.w;
        int u = (x - p.area.x) / s.scale;
        if (p.mirror) u = w - 1 - u;
        const int index = (y - p.origin_y) / s.scale * w + u;
        const auto *alpha = sprite_data(fish.kind, p.image) + s.w * s.h * 2;
        if (shape.map ? shape.map[index] != 0 : alpha[index] != 0) {
            scene.tap_at = 0;
            return s.name;
        }
    }
    const auto now = esp_timer_get_time();
    if (scene.tap_at && now - scene.tap_at < 460000 && std::abs(scene.tap_x - x) <= 48 &&
        std::abs(scene.tap_y - y) <= 48) {
        scene.scatter_until = now + 1050000;
        ++scene.scattered;
        scene.tap_at = 0;
    } else {
        scene.tap_at = now;
        scene.tap_x = x;
        scene.tap_y = y;
    }
    scene.ripple_x = std::clamp(x,12,468);
    scene.ripple_y = std::clamp(y,20,412);
    scene.ripple_at = esp_timer_get_time();
    lv_timer_ready(scene.behavior);
    return "";
}

FeedResult feed()
{
    LvglLock lock;
    if (!lock.held || !foreground() || !scene.animation) return FeedResult::NotOpen;
    const auto now = esp_timer_get_time();
    if (scene.last_feed && now - scene.last_feed < feed_cooldown_us) return FeedResult::Cooldown;
    scene.last_feed = scene.food_at = now;
    scene.eaten = 0;
    ++scene.feed_count;
    lv_timer_ready(scene.behavior);
    lv_timer_ready(scene.animation);
    return FeedResult::Accepted;
}

boost::json::object profile()
{
    LvglLock lock;
    if (!lock.held) return {};
    boost::json::array grass_tip_offsets;
    for (const auto &clump : grass_clumps) {
        grass_tip_offsets.emplace_back(scene.grass && clump.top < clump.bottom ?
            int(clump.rows[clump.top / background_scale].offsets[0]) : 0);
    }
    return {{"active",scene.animation != nullptr}, {"frames",scene.frames}, {"decisions",scene.decisions},
            {"swim_phases",scene.motion_maps ? swim::phases : 2}, {"turns",scene.turns}, {"evasions",scene.evasions},
            {"reef_frames",scene.reef_frames}, {"sky",scene.sky}, {"night",scene.night},
            {"bites",scene.bites}, {"scatter_count",scene.scattered}, {"follow_ticks",scene.follows},
            {"tilt_mg",int(scene.tilt*1000)},
            {"last_paint_us",scene.last_paint_us}, {"pixels",scene.painted_pixels}, {"direct_rows",scene.direct_rows},
            {"grass_active",bool(scene.grass)}, {"grass_moves",scene.grass_moves}, {"bubble_moves",scene.bubble_moves},
            {"grass_tip_offsets",std::move(grass_tip_offsets)},
            {"stock",scene.stock}, {"creatures",std::count_if(scene.fish.begin(), scene.fish.end(),
                [](const Fish &fish) { return stocked(fish.kind); })},
            {"feed_count",scene.feed_count}, {"food_visible",std::any_of(scene.pellets.begin(), scene.pellets.end(),
                [](Rect pellet) { return !pellet.empty(); })}};
}
}
