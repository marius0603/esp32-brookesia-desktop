/*
 * SPDX-FileCopyrightText: 2026 Espressif Systems (Shanghai) CO LTD
 *
 * SPDX-License-Identifier: CC0-1.0
 */
#include <algorithm>
#include <array>
#include <atomic>
#include <bitset>
#include <cstring>
#include <memory>
#include <string>
#include <utility>
#include <vector>
#include "esp_heap_caps.h"
#include "esp_timer.h"
#include "esp_log.h"
#include "esp_lv_adapter.h"
#include "lvgl.h"
#include "src/core/lv_obj_draw_private.h"
#include "src/core/lv_obj_scroll_private.h"
#include "src/misc/lv_area_private.h"
#include "src/draw/snapshot/lv_snapshot.h"
#include "src/misc/cache/instance/lv_image_cache.h"

#include "boost/json/array.hpp"
#include "boost/json/object.hpp"
#include "boost/json/value.hpp"

#include "private/utils.hpp"
#include "brookesia/gui_lvgl.hpp"
#include "brookesia/lib_utils/describe_helpers.hpp"
#include "brookesia/service_helper/media/display.hpp"
#include "brookesia/service_manager/helper/base.hpp"
#include "brookesia/service_manager/service/manager.hpp"
#include "display.hpp"
#include "audio_ownership.hpp"
#include "device_modes/resource_monitor.hpp"
#include "device_modes/resource_math.hpp"
#include "launcher_motion.hpp"
#include "launcher_strip.hpp"

extern "C" int brookesia_board_user_volume();
extern "C" bool brookesia_board_volume_muted();
extern "C" int brookesia_board_battery_status();
extern "C" bool brookesia_board_desktop_visible();
extern "C" unsigned brookesia_board_row_cache_app_id();
extern "C" bool brookesia_board_aquarium_visible();
extern "C" unsigned brookesia_panel_wide_desktop_draws();
extern "C" bool brookesia_board_screen_asleep();
extern "C" int brookesia_board_desktop_theme();

using namespace esp_brookesia;
using DisplayHelper = service::helper::Display;
using LvglDisplaySource = gui::lvgl::DisplaySource;

namespace {

constexpr uint32_t DISPLAY_SERVICE_TIMEOUT_MS = 1000;

std::atomic<bool> square_status_active{false};
std::atomic<uint32_t> square_status_fill{0x101714}, square_status_edge{0x304036}, square_status_ink{0xA7B2A9};
std::atomic<unsigned> square_wifi_state{0};

// The system layer survives application changes and full-screen app layouts.
// Read only the shared settings: querying the codec here could block the GUI.
lv_obj_t *make_status_badge(lv_obj_t *parent)
{
    auto *label=lv_label_create(parent);
    lv_obj_remove_flag(label,LV_OBJ_FLAG_CLICKABLE);
    lv_obj_set_style_text_font(label,&lv_font_montserrat_16,0);
    lv_obj_set_style_text_color(label,lv_color_hex(0xfff0d4),0);
    lv_obj_set_style_bg_color(label,lv_color_hex(0x3b2b29),0);
    lv_obj_set_style_bg_opa(label,LV_OPA_TRANSP,0);
    lv_obj_set_style_pad_hor(label,0,0);
    lv_obj_set_style_pad_ver(label,2,0);
    return label;
}

bool launcher_in_motion();

void update_status_bar(lv_timer_t *)
{
    static lv_obj_t *bar = nullptr;
    static std::array<lv_obj_t *, 5> badges{};
    static constexpr std::array<int, 5> square_x{28, 136, 245, 338, 431};
    static constexpr std::array<int, 5> square_width{94, 95, 80, 83, 24};
    static constexpr std::array<int, 5> legacy_x{8, 108, 210, 284, 431};
    static constexpr std::array<int, 5> legacy_width{84, 86, 58, 66, 24};
    static int previous_volume = -2, previous_battery = -1, previous_cpu = -2, previous_ram = -2;
    static int previous_theme = -1;
    static unsigned previous_wifi = 0;
    static bool was_square = false;
    static uint32_t previous_ink = 0, previous_fill = 0, previous_edge = 0;

    if (!brookesia_board_desktop_visible() || brookesia_board_screen_asleep()) {
        if (bar) lv_obj_add_flag(bar, LV_OBJ_FLAG_HIDDEN);
        return;
    }
    // Let the next idle tick paint CPU/RAM instead of extending a drag frame.
    if (bar && launcher_in_motion()) return;
    const bool square = square_status_active.load();
    const int theme = square ? -1 : brookesia_board_desktop_theme();
    const uint32_t ink = square ? square_status_ink.load() : theme == 1 ? 0xa7f2ff : 0xfff0d4;
    const uint32_t fill = square_status_fill.load(), edge = square_status_edge.load();
    const bool new_bar = bar == nullptr;
    if (new_bar) {
        bar = lv_obj_create(lv_layer_sys());
        lv_obj_remove_style_all(bar);
        lv_obj_remove_flag(bar, LV_OBJ_FLAG_CLICKABLE);
        lv_obj_remove_flag(bar, LV_OBJ_FLAG_SCROLLABLE);
        lv_obj_set_size(bar, lv_pct(100), 40);
        lv_obj_align(bar, LV_ALIGN_TOP_LEFT, 0, 0);
        for (auto &label : badges) {
            label = make_status_badge(bar);
            lv_label_set_long_mode(label, LV_LABEL_LONG_CLIP);
        }
        lv_label_set_text(badges[4], LV_SYMBOL_WIFI);
    }
    if (new_bar || square != was_square || theme != previous_theme || ink != previous_ink ||
            fill != previous_fill || edge != previous_edge) {
        lv_obj_set_style_bg_color(bar, lv_color_hex(fill), 0);
        lv_obj_set_style_bg_opa(bar, square ? LV_OPA_COVER : LV_OPA_TRANSP, 0);
        lv_obj_set_style_border_side(bar, LV_BORDER_SIDE_BOTTOM, 0);
        lv_obj_set_style_border_width(bar, square ? 1 : 0, 0);
        lv_obj_set_style_border_color(bar, lv_color_hex(edge), 0);
        for (size_t i = 0; i < badges.size(); ++i) {
            lv_obj_set_style_text_color(badges[i], lv_color_hex(ink), 0);
            lv_obj_set_width(badges[i], (square ? square_width : legacy_width)[i]);
            lv_obj_align(badges[i], LV_ALIGN_TOP_LEFT, (square ? square_x : legacy_x)[i], 9);
        }
        previous_theme = theme;
        previous_ink = ink;
        previous_fill = fill;
        previous_edge = edge;
        was_square = square;
        previous_wifi = 0;
    }
    const int requested = brookesia_board_user_volume();
    const bool muted = brookesia_board_volume_muted();
    const int volume = muted ? 0 : requested;
    const int key = volume + (muted ? 101 : 0);
    if (previous_volume != key) {
        if (volume < 0) lv_label_set_text_fmt(badges[2], "%s --", LV_SYMBOL_VOLUME_MID);
        else lv_label_set_text_fmt(badges[2], "%s %d%%", volume == 0 ? LV_SYMBOL_MUTE : LV_SYMBOL_VOLUME_MID, volume);
        previous_volume = key;
    }
    const int battery = brookesia_board_battery_status();
    const int level = battery & 255;
    if (previous_battery != battery) {
        char percent[12];
        if (level <= 100) lv_snprintf(percent, sizeof(percent), "%d%%", level);
        else lv_snprintf(percent, sizeof(percent), "%s", level == 102 && (battery & 512) ? "USB" : "--");
        const char *icon = battery & 256 ? LV_SYMBOL_CHARGE : level > 100 || level <= 10 ? LV_SYMBOL_BATTERY_EMPTY :
                           level <= 35 ? LV_SYMBOL_BATTERY_1 : level <= 65 ? LV_SYMBOL_BATTERY_2 :
                           level <= 90 ? LV_SYMBOL_BATTERY_3 : LV_SYMBOL_BATTERY_FULL;
        lv_label_set_text_fmt(badges[3], "%s %s", icon, percent);
        previous_battery = battery;
    }
    const auto resources = resource_monitor::snapshot();
    const int cpu = resource_math::rounded_percent(resources.cpu_basis_points);
    const int ram = resource_math::rounded_percent(resources.ram_basis_points);
    if (previous_cpu != cpu) {
        if (cpu < 0) lv_label_set_text(badges[0], "CPU --");
        else lv_label_set_text_fmt(badges[0], "CPU %d%%", cpu);
        previous_cpu = cpu;
    }
    if (previous_ram != ram) {
        if (ram < 0) lv_label_set_text(badges[1], "RAM --");
        else lv_label_set_text_fmt(badges[1], "RAM %d%%", ram);
        previous_ram = ram;
    }
    const unsigned wifi = square ? square_wifi_state.load() : 0;
    if (new_bar || previous_wifi != wifi || !wifi) {
        if (wifi) {
            lv_obj_remove_flag(badges[4], LV_OBJ_FLAG_HIDDEN);
            lv_obj_set_style_text_opa(badges[4], wifi == 2 ? LV_OPA_COVER : LV_OPA_50, 0);
        } else {
            lv_obj_add_flag(badges[4], LV_OBJ_FLAG_HIDDEN);
        }
        previous_wifi = wifi;
    }
    if (lv_obj_has_flag(bar, LV_OBJ_FLAG_HIDDEN)) lv_obj_remove_flag(bar, LV_OBJ_FLAG_HIDDEN);
    if (square && lv_obj_get_child(lv_layer_sys(), -1) != bar) lv_obj_move_foreground(bar);
}

// Count actual render cycles, excluding idle LVGL refresh timer wakeups.
// These logs are suppressed by the normal USB session log redirection.
struct RenderStats {
    int64_t started_us = 0;
    int64_t total_us = 0;
    int64_t max_us = 0;
    uint32_t count = 0;
};
RenderStats render_stats;
struct RefreshStats {
    int64_t started = 0, last_us = 0, max_us = 0, wait_started = 0, wait_us = 0;
    int64_t flush_started_us = 0, flush_us = 0, last_flush_us = 0;
    uint32_t count = 0, strips = 0, last_strips = 0, pixels = 0, last_pixels = 0;
} refresh_stats;

uint32_t launcher_settled_refreshes = 0;
uint32_t row_cache_full_row_invalidations = 0;
uint32_t row_cache_padded_flushes = 0;
uint32_t row_cache_batched_frames = 0;
uint64_t row_cache_output_pixels = 0;
constexpr int ROW_CACHE_WIDTH = 480;
constexpr int ROW_CACHE_HEIGHT = 480;
constexpr size_t ROW_CACHE_ROW_BYTES = ROW_CACHE_WIDTH * 2;
constexpr size_t ROW_CACHE_BYTES = ROW_CACHE_ROW_BYTES * ROW_CACHE_HEIGHT;
constexpr uint32_t ROW_CACHE_CAPS = MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT;
constexpr int64_t ROW_CACHE_RETRY_US = 500000;

// The LVGL port and display events use the same adapter lock. Only source
// handovers come from another task, so they post a reset for the next LVGL call.
std::atomic<bool> row_cache_output_changed{false};
struct DisplayRows {
    unsigned app_id = 0;
    lv_obj_t *screen = nullptr;
    std::unique_ptr<uint8_t, decltype(&heap_caps_free)> pixels{nullptr, heap_caps_free};
    std::bitset<ROW_CACHE_HEIGHT> valid_rows;
    int pending_start = ROW_CACHE_HEIGHT;
    int pending_end = 0;
    int64_t next_allocation_check = 0;
    bool prime_pending = false;
    bool repaint = false;
} display_rows;

bool sync_display_rows(lv_display_t *display)
{
    const auto app_id = brookesia_board_row_cache_app_id();
    auto *screen = app_id &&
                   lv_display_get_horizontal_resolution(display) == ROW_CACHE_WIDTH &&
                   lv_display_get_vertical_resolution(display) == ROW_CACHE_HEIGHT &&
                   lv_display_get_color_format(display) == LV_COLOR_FORMAT_RGB565
                   ? lv_display_get_screen_active(display) : nullptr;
    const bool output_changed = row_cache_output_changed.exchange(false);
    if (screen != display_rows.screen || app_id != display_rows.app_id) {
        display_rows = {};
        display_rows.screen = screen;
        display_rows.app_id = app_id;
        display_rows.repaint = screen != nullptr;
    } else if (output_changed && screen) {
        display_rows.valid_rows.reset();
        display_rows.repaint = true;
        display_rows.prime_pending = true;
    }
    return screen != nullptr;
}

bool rendering_frame = false;

void round_cached_rows(lv_event_t *event)
{
    // LVGL also emits INVALIDATE_AREA for its internal draw-buffer height probe.
    // Expanding that probe to a full screen can leave the flush loop with zero rows.
    if (rendering_frame) return;
    auto *display = static_cast<lv_display_t *>(lv_event_get_target(event));
    auto *area = static_cast<lv_area_t *>(lv_event_get_param(event));
    if (!sync_display_rows(display) || !area) return;
    if (display_rows.repaint) {
        // A source handover or failed present may have left stale pixels.
        *area = {0, 0, ROW_CACHE_WIDTH - 1, ROW_CACHE_HEIGHT - 1};
        display_rows.repaint = false;
        ++row_cache_full_row_invalidations;
    } else if (!display_rows.valid_rows.all() && (area->x1 != 0 || area->x2 != ROW_CACHE_WIDTH - 1)) {
        // Prime the shadow from complete rows. This is also the low-memory path.
        area->x1 = 0;
        area->x2 = ROW_CACHE_WIDTH - 1;
        ++row_cache_full_row_invalidations;
    }
}

// Keep the real buttons in the scroll tree for hit testing and click actions.
struct LauncherTile {
    lv_draw_buf_t buffer{};
    std::unique_ptr<uint8_t, decltype(&heap_caps_free)> pixels{nullptr, heap_caps_free};
    int x = 0;
    int y = 0;
};

struct LauncherSnapshot {
    lv_obj_t *items = nullptr;
    lv_obj_t *layer = nullptr;
    std::vector<LauncherTile> tiles;
    std::array<launcher_strip::Tile, 20> native{};
    size_t native_count = 0;
    uint16_t backdrop = 0;
    size_t bytes = 0;
    bool showing = false;
    bool awaiting_snap = false;
    uint32_t released_at = 0;
    int32_t drag_origin = 0;
    bool attempted = false;
    bool reclaimed_images = false;
};
LauncherSnapshot launcher_snapshot;
lv_obj_t *launcher_pager = nullptr;
std::atomic<bool> launcher_assets_changed{true};
std::atomic_uint launcher_app_start_depth{0};
uint32_t launcher_cached_scrolls = 0;
uint32_t launcher_cache_build_us = 0;
uint32_t launcher_tile_draws = 0;
uint32_t launcher_direct_strips = 0;
uint32_t launcher_input_ends = 0;
uint32_t launcher_last_handoff_ms = 0;
uint32_t launcher_last_snap_ms = 0;
uint32_t launcher_missed_releases = 0;
constexpr size_t LAUNCHER_CACHE_LIMIT = 1152 * 1024;

bool launcher_in_motion()
{
    return launcher_snapshot.showing || (launcher_pager && lv_obj_is_scrolling(launcher_pager));
}

bool launcher_is_visible()
{
    return launcher_pager && brookesia_board_desktop_visible() && !brookesia_board_screen_asleep() &&
           lv_obj_get_screen(launcher_pager) == lv_display_get_screen_active(lv_obj_get_display(launcher_pager));
}

bool launcher_pointer_pressed()
{
    for (auto *input = lv_indev_get_next(nullptr); input; input = lv_indev_get_next(input)) {
        if (lv_indev_get_type(input) == LV_INDEV_TYPE_POINTER && lv_indev_get_state(input) == LV_INDEV_STATE_PRESSED) {
            return true;
        }
    }
    return false;
}

void show_launcher_snapshot(bool show)
{
    if (show == launcher_snapshot.showing || !launcher_snapshot.layer) return;
    if (show) {
        lv_obj_set_style_opa_layered(launcher_snapshot.items, LV_OPA_TRANSP, LV_PART_MAIN);
        lv_obj_remove_flag(launcher_snapshot.layer, LV_OBJ_FLAG_HIDDEN);
    } else {
        lv_obj_add_flag(launcher_snapshot.layer, LV_OBJ_FLAG_HIDDEN);
        lv_obj_remove_local_style_prop(launcher_snapshot.items, LV_STYLE_OPA_LAYERED, LV_PART_MAIN);
    }
    launcher_snapshot.showing = show;
}

void release_launcher_snapshot()
{
    launcher_snapshot.native_count = 0;
    launcher_snapshot.awaiting_snap = false;
    show_launcher_snapshot(false);
    if (!launcher_snapshot.tiles.empty()) {
        lv_obj_clean(launcher_snapshot.layer);
        for (auto &tile : launcher_snapshot.tiles) lv_image_cache_drop(&tile.buffer);
        launcher_snapshot.tiles.clear();
        launcher_snapshot.bytes = 0;
    }
    launcher_snapshot.attempted = false;
    launcher_snapshot.reclaimed_images = false;
}

// Only the opaque, untransformed root of a square desktop can be copied
// directly. Any other target retains normal LVGL background and image draws.
void draw_native_launcher(lv_event_t *event)
{
#if LV_USE_OS == LV_OS_NONE && !LV_DRAW_TRANSFORM_USE_MATRIX
    auto *object = lv_event_get_current_target_obj(event);
    auto &cache = launcher_snapshot;
    if (!cache.native_count || object != cache.layer || lv_event_get_target(event) != object ||
            !cache.showing || launcher_assets_changed.load()) return;
    auto *layer = lv_event_get_layer(event);
    if (!layer || layer->parent || layer->opa != LV_OPA_COVER || layer->recolor.alpha ||
            layer->color_format != LV_COLOR_FORMAT_RGB565) return;
    auto *buf = layer->draw_buf;
    if (!buf || !buf->data || buf->header.cf != LV_COLOR_FORMAT_RGB565 || (buf->header.stride & 1)) return;
    lv_area_t origin, clip;
    lv_obj_get_coords(object, &origin);
    if (!lv_area_intersect(&clip, &origin, &layer->_clip_area)) return;
    const int left = clip.x1 - layer->buf_area.x1, top = clip.y1 - layer->buf_area.y1;
    const int width = lv_area_get_width(&clip), height = lv_area_get_height(&clip);
    if (left < 0 || top < 0 || left + width > buf->header.w || top + height > buf->header.h) return;
    // On this single synchronous SW draw unit, retire preceding completed
    // tasks. Never write into a buffer with outstanding drawing commands.
    if (layer->draw_task_head) lv_draw_dispatch_layer(lv_obj_get_display(object), layer);
    if (layer->draw_task_head) return;
    auto *out = reinterpret_cast<uint16_t *>(buf->data + top * buf->header.stride) + left;
    const auto drawn = launcher_strip::compose(out, buf->header.stride / 2, clip.x1 - origin.x1,
                      clip.y1 - origin.y1, width, height, cache.backdrop, cache.native.data(), cache.native_count);
    if (!drawn) return;
    ++launcher_direct_strips;
    launcher_tile_draws += drawn;
    lv_event_stop_processing(event);
#endif
}

// Submit just the tiles intersecting this draw strip. The layer itself covers
// the solid grid background, so LVGL can skip the underlying button tree.
void draw_launcher_tiles(lv_event_t *event)
{
    auto *object = lv_event_get_current_target_obj(event);
    if (object != launcher_snapshot.layer || lv_event_get_target(event) != object) return;
    auto *layer = lv_event_get_layer(event);
    lv_area_t origin;
    lv_obj_get_coords(object, &origin);
    lv_draw_image_dsc_t image;
    lv_draw_image_dsc_init(&image);
    for (const auto &tile : launcher_snapshot.tiles) {
        const auto x = origin.x1 + tile.x;
        const auto y = origin.y1 + tile.y;
        const lv_area_t area{x, y, x + int(tile.buffer.header.w) - 1, y + int(tile.buffer.header.h) - 1};
        const auto &clip = layer->_clip_area;
        if (area.x2 < clip.x1 || area.x1 > clip.x2 || area.y2 < clip.y1 || area.y1 > clip.y2) continue;
        image.src = &tile.buffer;
        lv_draw_image(layer, &image, &area);
        ++launcher_tile_draws;
    }
}

void maintain_launcher_snapshot(lv_timer_t *)
{
    if (launcher_assets_changed.exchange(false)) {
        release_launcher_snapshot();
        // A new header needs decode space before the first tile is captured.
        // This timer runs on the LVGL thread, outside any active draw pass.
        if (launcher_is_visible()) lv_image_cache_drop(nullptr);
        return;
    }
    if (!launcher_is_visible()) {
        if (!launcher_snapshot.tiles.empty() || launcher_snapshot.awaiting_snap) release_launcher_snapshot();
        return;
    }
    // A very short drag can reach LVGL between two service samples. If the
    // shell never chose a page, return to the last target, not a half page.
    if (launcher_snapshot.awaiting_snap && lv_tick_elaps(launcher_snapshot.released_at) >= 180 &&
            !launcher_pointer_pressed() && !lv_obj_is_scrolling(launcher_pager)) {
        launcher_snapshot.awaiting_snap = false;
        const auto origin = launcher_snapshot.drag_origin;
        if (lv_obj_get_scroll_x(launcher_pager) != origin) {
            ++launcher_missed_releases;
            lv_obj_scroll_to_x(launcher_pager, origin, LV_ANIM_ON);
        } else {
            show_launcher_snapshot(false);
        }
        return;
    }
    if (launcher_app_start_depth.load() != 0 || !launcher_snapshot.items || launcher_snapshot.attempted ||
            launcher_pointer_pressed() ||
            lv_obj_is_scrolling(launcher_pager) || local_audio::audiobook_busy || local_audio::radio_busy) {
        return;
    }
    auto *items = launcher_snapshot.items;
    lv_obj_update_layout(items);
    const auto width = lv_obj_get_width(items);
    const auto height = lv_obj_get_height(items);
    const auto child_count = lv_obj_get_child_count(items);
    if (width <= lv_obj_get_width(launcher_pager) || height <= 0 || !child_count) return;

    const auto started = esp_timer_get_time();
    const size_t spare = 1024 * 1024;
    const bool solid = square_status_active.load();
    size_t available = heap_caps_get_free_size(MALLOC_CAP_SPIRAM);
    if (solid && available < spare + LAUNCHER_CACHE_LIMIT) {
        // A recently closed app may leave a substantial decoded image cache.
        // Check the whole grid before allocating any tiles. Reclaim at most
        // once per rebuild, under the LVGL timer lock, and retain the reserve.
        size_t retained = 0, scratch = 0;
        for (uint32_t i = 0; i < child_count; ++i) {
            auto *button = lv_obj_get_child(items, i);
            if (lv_obj_has_flag(button, LV_OBJ_FLAG_HIDDEN)) continue;
            const auto pad = 2 * lv_obj_get_ext_draw_size(button);
            const auto w = lv_obj_get_width(button) + pad;
            const auto h = lv_obj_get_height(button) + pad;
            if (w <= 0 || h <= 0) return;
            retained += size_t(lv_draw_buf_width_to_stride(w, LV_COLOR_FORMAT_RGB565)) * h;
            const size_t rgba = lv_draw_buf_width_to_stride(w, LV_COLOR_FORMAT_ARGB8888) * size_t(h);
            scratch = std::max(scratch, rgba);
        }
        const auto needed = retained + scratch;
        if (needed > LAUNCHER_CACHE_LIMIT) {
            launcher_snapshot.attempted = true;
            return;
        }
        if (available < spare + needed && !launcher_snapshot.reclaimed_images) {
            launcher_snapshot.reclaimed_images = true;
            lv_image_cache_drop(nullptr);
            available = heap_caps_get_free_size(MALLOC_CAP_SPIRAM);
        }
        if (available < spare + needed) return;
    }
    if (available <= spare) return;
    const size_t budget = std::min(LAUNCHER_CACHE_LIMIT, available - spare);
    lv_area_t item_area, pager_area;
    lv_obj_get_coords(items, &item_area);
    lv_obj_get_coords(launcher_pager, &pager_area);

    std::vector<LauncherTile> tiles;
    tiles.reserve(child_count);
    // The square pager scrolls over a solid surface. Composite its rounded
    // edges once, keeping the transparent format for wallpaper launchers.
    const auto backdrop = lv_color_hex(square_status_fill.load());
    const auto format = solid ? LV_COLOR_FORMAT_RGB565 : LV_COLOR_FORMAT_ARGB8888;
    std::unique_ptr<uint8_t, decltype(&heap_caps_free)> scratch{nullptr, heap_caps_free};
    size_t scratch_bytes = 0;
    size_t total_bytes = 0;
    for (uint32_t index = 0; index < child_count; ++index) {
        auto *button = lv_obj_get_child(items, index);
        if (lv_obj_has_flag(button, LV_OBJ_FLAG_HIDDEN)) continue;
        const auto extension = lv_obj_get_ext_draw_size(button);
        const auto tile_width = lv_obj_get_width(button) + 2 * extension;
        const auto tile_height = lv_obj_get_height(button) + 2 * extension;
        if (tile_width <= 0 || tile_height <= 0) return;
        const auto stride = lv_draw_buf_width_to_stride(tile_width, format);
        const size_t bytes = size_t(stride) * tile_height;
        const auto rgba_stride = lv_draw_buf_width_to_stride(tile_width, LV_COLOR_FORMAT_ARGB8888);
        const size_t temporary = solid ? size_t(rgba_stride) * tile_height : 0;
        if (bytes + std::max(scratch_bytes, temporary) > budget - total_bytes) {
            launcher_snapshot.attempted = true;
            return;
        }
        if (temporary > scratch_bytes) {
            scratch.reset();
            scratch.reset(static_cast<uint8_t *>(
                heap_caps_aligned_alloc(64, temporary, MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT)));
            if (!scratch) {
                launcher_snapshot.attempted = true;
                return;
            }
            scratch_bytes = temporary;
        }
        auto &tile = tiles.emplace_back();
        tile.pixels.reset(static_cast<uint8_t *>(
            heap_caps_aligned_alloc(64, bytes, MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT)));
        lv_draw_buf_t rgba{};
        if (!tile.pixels ||
                lv_draw_buf_init(&tile.buffer, tile_width, tile_height, format, stride, tile.pixels.get(), bytes) != LV_RESULT_OK ||
                (solid && lv_draw_buf_init(&rgba, tile_width, tile_height, LV_COLOR_FORMAT_ARGB8888,
                                           rgba_stride, scratch.get(), scratch_bytes) != LV_RESULT_OK) ||
                lv_snapshot_take_to_draw_buf(button, LV_COLOR_FORMAT_ARGB8888, solid ? &rgba : &tile.buffer) != LV_RESULT_OK) {
            launcher_snapshot.attempted = true;
            return;
        }
        if (solid) {
            for (int y = 0; y < tile_height; ++y) {
                const auto *src = reinterpret_cast<const lv_color32_t *>(rgba.data + y * rgba.header.stride);
                auto *dst = reinterpret_cast<uint16_t *>(tile.buffer.data + y * stride);
                for (int x = 0; x < tile_width; ++x) {
                    const auto &p = src[x];
                    const auto color = lv_color_make(p.red, p.green, p.blue);
                    dst[x] = lv_color_to_u16(p.alpha == 255 ? color : lv_color_mix(color, backdrop, p.alpha));
                }
            }
        }
        lv_area_t area;
        lv_obj_get_coords(button, &area);
        tile.x = area.x1 - item_area.x1 - extension;
        tile.y = area.y1 - item_area.y1 - extension;
        total_bytes += bytes;
    }
    if (tiles.empty()) return;

    // A single, non-interactive sibling follows the original button strip.
    if (!launcher_snapshot.layer) {
        launcher_snapshot.layer = lv_obj_create(launcher_pager);
        lv_obj_remove_style_all(launcher_snapshot.layer);
        lv_obj_remove_flag(launcher_snapshot.layer, LV_OBJ_FLAG_CLICKABLE);
        lv_obj_remove_flag(launcher_snapshot.layer, LV_OBJ_FLAG_SCROLLABLE);
        lv_obj_add_flag(launcher_snapshot.layer, LV_OBJ_FLAG_IGNORE_LAYOUT);
        lv_obj_add_flag(launcher_snapshot.layer, LV_OBJ_FLAG_HIDDEN);
        lv_obj_add_event_cb(launcher_snapshot.layer, draw_native_launcher,
                            static_cast<lv_event_code_t>(LV_EVENT_DRAW_MAIN | LV_EVENT_PREPROCESS), nullptr);
        lv_obj_add_event_cb(launcher_snapshot.layer, draw_launcher_tiles, LV_EVENT_DRAW_MAIN, nullptr);
    }
    lv_obj_set_style_bg_color(launcher_snapshot.layer, backdrop, LV_PART_MAIN);
    lv_obj_set_style_bg_opa(launcher_snapshot.layer, solid ? LV_OPA_COVER : LV_OPA_TRANSP, LV_PART_MAIN);
    lv_obj_set_size(launcher_snapshot.layer, width, height);
    lv_obj_set_pos(launcher_snapshot.layer, item_area.x1 - pager_area.x1 + lv_obj_get_scroll_x(launcher_pager),
                  item_area.y1 - pager_area.y1 + lv_obj_get_scroll_y(launcher_pager));
    launcher_snapshot.tiles = std::move(tiles);
    launcher_snapshot.native_count = 0;
    if (solid && launcher_snapshot.tiles.size() <= launcher_snapshot.native.size()) {
        launcher_snapshot.backdrop = lv_color_to_u16(backdrop);
        for (const auto &tile : launcher_snapshot.tiles) {
            const auto &h = tile.buffer.header;
            launcher_snapshot.native[launcher_snapshot.native_count++] = {
                reinterpret_cast<const uint16_t *>(tile.buffer.data), tile.x, tile.y,
                int(h.w), int(h.h), int(h.stride / 2)};
        }
    }
    launcher_snapshot.bytes = total_bytes;
    launcher_snapshot.attempted = true;
    launcher_cache_build_us = esp_timer_get_time() - started;
}

void start_launcher_scroll(lv_event_t *event)
{
    if (lv_event_get_target(event) != launcher_pager || !launcher_is_visible()) return;
    // A native drag has no animation. LVGL passes the pending scroll animation
    // on release, before it copies it, including on an uncached desktop.
    if (auto *anim = lv_event_get_scroll_anim(event)) {
        if (launcher_snapshot.awaiting_snap) {
            launcher_last_handoff_ms = lv_tick_elaps(launcher_snapshot.released_at);
        }
        launcher_last_snap_ms = launcher_motion::snap_ms(
            anim->end_value - anim->start_value, lv_obj_get_width(launcher_pager));
        lv_anim_set_duration(anim, launcher_last_snap_ms);
    } else if (!launcher_snapshot.awaiting_snap) {
        lv_point_t end{};
        lv_obj_get_scroll_end(launcher_pager, &end);
        launcher_snapshot.drag_origin = end.x;
    }
    launcher_snapshot.awaiting_snap = false;
    if (!launcher_snapshot.tiles.empty() && !launcher_assets_changed.load()) {
        show_launcher_snapshot(true);
        ++launcher_cached_scrolls;
    }
}

void launcher_items_changed(lv_event_t *event)
{
    if (lv_event_get_target(event) != launcher_snapshot.items) return;
    if (lv_event_get_code(event) == LV_EVENT_DELETE) {
        release_launcher_snapshot();
        launcher_snapshot.items = nullptr;
    }
    launcher_assets_changed.store(true);
}

void delete_launcher_pager(lv_event_t *event)
{
    if (lv_event_get_target(event) == launcher_pager) {
        // The parent's LV_EVENT_DELETE arrives while its children are alive.
        release_launcher_snapshot();
        launcher_snapshot = {};
        launcher_pager = nullptr;
    }
}

void refresh_settled_launcher(lv_event_t *event)
{
    auto *pager = static_cast<lv_obj_t *>(lv_event_get_current_target(event));
    if (lv_event_get_target(event) != pager) return;
    // LVGL sends an input end before the shell's debounced release, then a
    // second end after the snap. Keep the cached strip across that handoff.
    const auto width = lv_obj_get_width(pager);
    if (lv_event_get_param(event) && width > 0 && lv_obj_get_scroll_x(pager) % width != 0 &&
            launcher_is_visible()) {
        launcher_snapshot.awaiting_snap = true;
        ++launcher_input_ends;
        launcher_snapshot.released_at = lv_tick_get();
        return;
    }
    launcher_snapshot.awaiting_snap = false;
    show_launcher_snapshot(false);
    if (!brookesia_board_desktop_visible() || brookesia_board_screen_asleep()) return;

    auto *screen = lv_obj_get_screen(pager);
    auto *display = lv_obj_get_display(pager);
    if (screen != lv_display_get_screen_active(display)) {
        return;
    }

    // Partial transfers at the viewport edge can leave a column of pixels on
    // this panel. Repaint complete rows once per scroll end, allowing the
    // ordinary partial redraws to keep the viewport responsive during a drag.
    lv_area_t area;
    lv_obj_get_coords(pager, &area);
    area.x1 = 0;
    area.x2 = lv_display_get_horizontal_resolution(display) - 1;
    if (lv_obj_invalidate_area(screen, &area) == LV_RESULT_OK) {
        ++launcher_settled_refreshes;
    }
}

void render_event(lv_event_t *event)
{
    const auto code = lv_event_get_code(event);
    const auto now = esp_timer_get_time();
    if (code == LV_EVENT_REFR_START) {
        refresh_stats.started = now;
        refresh_stats.strips = 0;
        refresh_stats.wait_us = 0;
        refresh_stats.flush_us = 0;
        refresh_stats.pixels = 0;
    } else if (code == LV_EVENT_REFR_READY && refresh_stats.started) {
        if (refresh_stats.strips) {
            refresh_stats.last_us = now-refresh_stats.started;
            refresh_stats.max_us = std::max(refresh_stats.max_us, refresh_stats.last_us);
            refresh_stats.last_strips = refresh_stats.strips;
            refresh_stats.last_flush_us = refresh_stats.flush_us;
            refresh_stats.last_pixels = refresh_stats.pixels;
            ++refresh_stats.count;
        }
        refresh_stats.started = 0;
        auto *display = static_cast<lv_display_t *>(lv_event_get_target(event));
        if (sync_display_rows(display) && display_rows.pixels && display_rows.prime_pending) {
            display_rows.prime_pending = false;
            if (!display_rows.valid_rows.all()) lv_obj_invalidate(display_rows.screen);
        }
    } else if (code == LV_EVENT_FLUSH_START) {
        ++refresh_stats.strips;
        const auto *area = static_cast<const lv_area_t *>(lv_event_get_param(event));
        if (area) refresh_stats.pixels += lv_area_get_size(area);
        refresh_stats.flush_started_us = now;
    } else if (code == LV_EVENT_FLUSH_FINISH && refresh_stats.flush_started_us) {
        refresh_stats.flush_us += now - refresh_stats.flush_started_us;
        refresh_stats.flush_started_us = 0;
    } else if (code == LV_EVENT_FLUSH_WAIT_START) {
        refresh_stats.wait_started = now;
    } else if (code == LV_EVENT_FLUSH_WAIT_FINISH && refresh_stats.wait_started) {
        refresh_stats.wait_us += now-refresh_stats.wait_started;
        refresh_stats.wait_started = 0;
    }
    if (code == LV_EVENT_RENDER_START || code == LV_EVENT_RENDER_READY) {
        rendering_frame = code == LV_EVENT_RENDER_START;
    }
    if (code == LV_EVENT_RENDER_START) {
        display_rows.pending_start = ROW_CACHE_HEIGHT;
        display_rows.pending_end = 0;
        render_stats.started_us = esp_timer_get_time();
    } else if (lv_event_get_code(event) == LV_EVENT_RENDER_READY && render_stats.started_us != 0) {
        const auto elapsed = esp_timer_get_time() - render_stats.started_us;
        render_stats.total_us += elapsed;
        render_stats.max_us = std::max(render_stats.max_us, elapsed);
        render_stats.count++;
        render_stats.started_us = 0;
    }
}

void log_render_stats(lv_timer_t *)
{
    if (render_stats.count != 0) {
        ESP_LOGI("S3_PERF", "render cycles=%lu avg_us=%lld max_us=%lld",
                 static_cast<unsigned long>(render_stats.count),
                 static_cast<long long>(render_stats.total_us / render_stats.count),
                 static_cast<long long>(render_stats.max_us));
        render_stats = {};
    }
}

} // namespace

extern "C" void brookesia_board_square_status_colors(bool enabled, uint32_t fill, uint32_t edge, uint32_t ink)
{
    square_status_fill = fill;
    square_status_edge = edge;
    square_status_ink = ink;
    square_status_active = enabled;
}

extern "C" void brookesia_board_square_wifi_status(bool visible, bool connected)
{
    square_wifi_state = visible ? (connected ? 2 : 1) : 0;
}

extern "C" void brookesia_board_lvgl_output_changed()
{
    row_cache_output_changed.store(true);
}

extern "C" void brookesia_board_lvgl_flush_failed(lv_display_t *display)
{
    if (sync_display_rows(display)) {
        display_rows.valid_rows.reset();
        display_rows.repaint = true;
        display_rows.prime_pending = true;
    }
}

extern "C" esp_err_t brookesia_board_prepare_lvgl_flush(
    lv_display_t *display, int *x_start, int *y_start, int *x_end, int *y_end, const void **pixels
)
{
    if (!sync_display_rows(display)) return ESP_OK;
    const int top = *y_start, bottom = *y_end;
    if (*x_start < 0 || *x_end > ROW_CACHE_WIDTH || *x_start >= *x_end ||
            top < 0 || bottom > ROW_CACHE_HEIGHT || top >= bottom || !*pixels) {
        return ESP_ERR_INVALID_STATE;
    }

    const bool full_width = *x_start == 0 && *x_end == ROW_CACHE_WIDTH;
    const bool full_frame = full_width && top == 0 && bottom == ROW_CACHE_HEIGHT;
    const auto output_pixels = uint64_t(ROW_CACHE_WIDTH) * (bottom - top);
    if (full_frame) display_rows.repaint = false;
    const auto now = esp_timer_get_time();
    // The aquarium already owns a complete RGB565 buffer in eight bands.
    // Keep LVGL's full-row invalidation for the CO5300 without allocating a
    // second 460800-byte shadow or copying its unchanged gaps.
    if (!display_rows.pixels && !brookesia_board_aquarium_visible() && now >= display_rows.next_allocation_check) {
        // App handover can briefly fragment PSRAM. Keep sending full rows
        // until there is room for a shadow buffer, then prime it once.
        display_rows.next_allocation_check = now + ROW_CACHE_RETRY_US;
        if (!local_audio::audiobook_busy.load() && heap_caps_get_largest_free_block(ROW_CACHE_CAPS) >= ROW_CACHE_BYTES) {
            display_rows.pixels.reset(static_cast<uint8_t *>(heap_caps_malloc(ROW_CACHE_BYTES, ROW_CACHE_CAPS)));
            display_rows.prime_pending = bool(display_rows.pixels);
        }
    }
    if (!full_width && !display_rows.valid_rows.all()) {
        // A rectangle can have been queued just before an output handover.
        // Wait for freshly painted rows before using it to form a full row.
        display_rows.repaint = true;
        return ESP_ERR_NOT_ALLOWED;
    }
    if (!display_rows.pixels) {
        row_cache_output_pixels += output_pixels;
        return ESP_OK;
    }

    const bool batch = rendering_frame && brookesia_board_aquarium_visible() && display_rows.valid_rows.all();
    auto *rows = display_rows.pixels.get() + top * ROW_CACHE_ROW_BYTES;
    if (full_width) {
        std::memcpy(rows, *pixels, (bottom - top) * ROW_CACHE_ROW_BYTES);
        for (int y = top; y < bottom; ++y) display_rows.valid_rows.set(y);
    } else {
        const size_t dirty_bytes = (*x_end - *x_start) * 2;
        auto *dst = rows + *x_start * 2;
        const auto *src = static_cast<const uint8_t *>(*pixels);
        for (int y = top; y < bottom; ++y) {
            std::memcpy(dst, src, dirty_bytes);
            dst += ROW_CACHE_ROW_BYTES;
            src += dirty_bytes;
        }
        // CO5300 still receives complete rows, including the cached pixels
        // outside the rectangle that LVGL just drew.
        *pixels = rows;
        *x_start = 0;
        *x_end = ROW_CACHE_WIDTH;
        ++row_cache_padded_flushes;
    }
    if (batch) {
        // Merge overlapping LVGL rectangles before touching the panel. The
        // adapter releases skipped draw buffers without waiting for DMA.
        display_rows.pending_start = std::min(display_rows.pending_start, top);
        display_rows.pending_end = std::max(display_rows.pending_end, bottom);
        if (!lv_display_flush_is_last(display)) return ESP_ERR_NOT_ALLOWED;
        *x_start = 0;
        *x_end = ROW_CACHE_WIDTH;
        *y_start = display_rows.pending_start;
        *y_end = display_rows.pending_end;
        *pixels = display_rows.pixels.get() + *y_start * ROW_CACHE_ROW_BYTES;
        row_cache_output_pixels += uint64_t(ROW_CACHE_WIDTH) * (*y_end - *y_start);
        ++row_cache_batched_frames;
        return ESP_OK;
    }
    row_cache_output_pixels += output_pixels;
    return ESP_OK;
}

extern "C" void brookesia_board_attach_launcher_pager(lv_obj_t *pager)
{
    launcher_pager = pager;
    lv_obj_add_event_cb(pager, start_launcher_scroll, LV_EVENT_SCROLL_BEGIN, nullptr);
    lv_obj_add_event_cb(pager, refresh_settled_launcher, LV_EVENT_SCROLL_END, nullptr);
    lv_obj_add_event_cb(pager, delete_launcher_pager, LV_EVENT_DELETE, nullptr);
}

extern "C" void brookesia_board_attach_launcher_items(lv_obj_t *items)
{
    launcher_snapshot.items = items;
    launcher_assets_changed.store(true);
    lv_obj_add_event_cb(items, launcher_items_changed, LV_EVENT_CHILD_CHANGED, nullptr);
    lv_obj_add_event_cb(items, launcher_items_changed, LV_EVENT_SIZE_CHANGED, nullptr);
    lv_obj_add_event_cb(items, launcher_items_changed, LV_EVENT_DELETE, nullptr);
}

extern "C" void brookesia_board_launcher_app_start(bool starting)
{
    if (!starting) {
        launcher_app_start_depth.fetch_sub(1);
        return;
    }
    // App images and GUI documents allocate PSRAM before the foreground notice.
    // Release the desktop pixels immediately and keep them released until the
    // start transaction finishes, including failure and rollback paths.
    launcher_app_start_depth.fetch_add(1);
    if (esp_lv_adapter_lock(-1) == ESP_OK) {
        release_launcher_snapshot();
        // Encoded app assets remain owned by Brookesia. Release disposable
        // decodes here, before GUI parsing fragments the space needed by a
        // clock face or a game canvas. Never evict from a drawing callback.
        lv_image_cache_drop(nullptr);
        esp_lv_adapter_unlock();
    }
}

extern "C" void brookesia_board_launcher_assets_changed()
{
    launcher_assets_changed.store(true);
}

namespace {
constexpr int LAUNCHER_SWEEP_STEPS = 12;
struct LauncherSweep {
    lv_timer_t *timer = nullptr;
    lv_obj_t *pager = nullptr;
    int width = 0;
    int origin = 0;
    int position = 0;
    int step = 0;
    int64_t previous_done = 0;
    bool cached = false;
    bool interrupted = false;
    boost::json::array frames;
} launcher_sweep;

void finish_launcher_sweep()
{
    lv_timer_delete(launcher_sweep.timer);
    launcher_sweep.timer = nullptr;
}

void measure_launcher_frame(lv_timer_t *)
{
    if (!launcher_is_visible() || launcher_sweep.pager != launcher_pager ||
            launcher_pointer_pressed() || launcher_app_start_depth.load()) {
        launcher_sweep.interrupted = true;
        show_launcher_snapshot(false);
        finish_launcher_sweep();
        return;
    }

    auto *display = lv_obj_get_display(launcher_pager);
    if (!launcher_sweep.previous_done) {
        if (launcher_sweep.cached) {
            lv_obj_send_event(launcher_pager, LV_EVENT_SCROLL_BEGIN, nullptr);
            if (!launcher_snapshot.showing) {
                launcher_sweep.interrupted = true;
                finish_launcher_sweep();
                return;
            }
        }
        lv_refr_now(display);
        launcher_sweep.previous_done = esp_timer_get_time();
        return;
    }

    const auto i = ++launcher_sweep.step;
    const int fraction = i <= LAUNCHER_SWEEP_STEPS ? i : 2 * LAUNCHER_SWEEP_STEPS - i;
    const int direction = launcher_sweep.origin == 0 ? 1 : -1;
    const int next = launcher_sweep.origin + direction * launcher_sweep.width * fraction / LAUNCHER_SWEEP_STEPS;
    const auto started = esp_timer_get_time();
    lv_obj_scroll_by_raw(launcher_pager, launcher_sweep.position - next, 0);
    lv_refr_now(display);
    const auto done = esp_timer_get_time();
    launcher_sweep.frames.push_back(boost::json::object{
        {"refresh_us",done - started},{"interval_us",done - launcher_sweep.previous_done},
        {"flush_us",refresh_stats.last_flush_us},{"pixels",refresh_stats.last_pixels}});
    launcher_sweep.previous_done = done;
    launcher_sweep.position = next;
    if (i == 2 * LAUNCHER_SWEEP_STEPS) {
        lv_obj_send_event(launcher_pager, LV_EVENT_SCROLL_END, nullptr);
        finish_launcher_sweep();
    }
}
} // namespace

bool board_start_launcher_profile(bool cached)
{
    if (launcher_sweep.timer || !launcher_is_visible() || launcher_pointer_pressed() ||
            lv_obj_is_scrolling(launcher_pager) || !launcher_snapshot.items) return false;
    if (cached && (launcher_snapshot.tiles.empty() || launcher_assets_changed.load())) return false;

    const auto width = lv_obj_get_width(launcher_pager);
    const auto x = lv_obj_get_scroll_x(launcher_pager);
    if (width < 100 || (x != 0 && x != width) || lv_obj_get_width(launcher_snapshot.items) < 2 * width) {
        return false;
    }

    // Keep the diagnostic on the native GUI task, yielding between frames.
    launcher_sweep = {};
    launcher_sweep.pager = launcher_pager;
    launcher_sweep.width = width;
    launcher_sweep.origin = x;
    launcher_sweep.position = x;
    launcher_sweep.cached = cached;
    launcher_sweep.frames.reserve(2 * LAUNCHER_SWEEP_STEPS);
    launcher_sweep.timer = lv_timer_create(measure_launcher_frame, 5, nullptr);
    return launcher_sweep.timer != nullptr;
}

boost::json::object board_launcher_profile_result()
{
    if (launcher_sweep.timer) return {{"running",true}};
    boost::json::array cells;
    if (launcher_snapshot.items && launcher_pager) {
        for (uint32_t i = 0; i < lv_obj_get_child_count(launcher_snapshot.items) && i < 32; ++i) {
            auto *button = lv_obj_get_child(launcher_snapshot.items, i);
            if (lv_obj_has_flag(button, LV_OBJ_FLAG_HIDDEN)) continue;
            cells.push_back(boost::json::array{lv_obj_get_x(button), lv_obj_get_y(button),
                                               lv_obj_get_width(button), lv_obj_get_height(button)});
        }
    }
    return {{"running",false},{"cached",launcher_sweep.cached},{"interrupted",launcher_sweep.interrupted},
            {"grid_width",launcher_pager ? lv_obj_get_width(launcher_pager) : 0},
            {"grid_height",launcher_pager ? lv_obj_get_height(launcher_pager) : 0},
            {"scroll_x",launcher_pager ? lv_obj_get_scroll_x(launcher_pager) : 0},
            {"cells",std::move(cells)},
            {"frames",launcher_sweep.frames},{"build_us",launcher_cache_build_us},
            {"tile_draws",launcher_tile_draws},{"last_snap_ms",launcher_last_snap_ms},
            {"missed_releases",launcher_missed_releases},
            {"direct_strips",launcher_direct_strips},{"input_ends",launcher_input_ends},
            {"last_handoff_ms",launcher_last_handoff_ms},
            {"cache_bytes",launcher_snapshot.bytes}};
}

boost::json::object board_display_profile(bool force_refresh)
{
    auto *display = LvglDisplaySource::get_instance().display();
    int64_t forced_us = 0;
    if (force_refresh && display) {
        lv_obj_invalidate(lv_display_get_screen_active(display));
        const auto started = esp_timer_get_time();
        lv_refr_now(display);
        forced_us = esp_timer_get_time()-started;
    }
    boost::json::array canvases;
    const auto inspect = [&](auto &&self, lv_obj_t *object) -> void {
        if (!object) return;
        if (lv_obj_check_type(object, &lv_canvas_class)) {
            const auto *buffer = lv_canvas_get_draw_buf(object);
            if (buffer && buffer->data && buffer->header.w > 26 && buffer->header.h > 26) {
                const auto corner = lv_canvas_get_px(object, 0, 0);
                const auto inside = lv_canvas_get_px(object, 26, 26);
                canvases.push_back(boost::json::object{
                    {"width",buffer->header.w},{"height",buffer->header.h},
                    {"bytes",uint64_t(buffer->header.stride)*buffer->header.h},
                    {"corner_rgb",uint32_t(corner.red)<<16 | uint32_t(corner.green)<<8 | corner.blue},
                    {"inside_rgb",uint32_t(inside.red)<<16 | uint32_t(inside.green)<<8 | inside.blue}});
            }
        }
        for (uint32_t i=0; i<lv_obj_get_child_count(object); ++i) self(self,lv_obj_get_child(object,i));
    };
    if (display) {
        inspect(inspect,lv_display_get_layer_bottom(display));
        inspect(inspect,lv_display_get_screen_active(display));
        inspect(inspect,lv_display_get_layer_top(display));
        inspect(inspect,lv_display_get_layer_sys(display));
    }
    return {{"launcher_settled_refreshes",launcher_settled_refreshes},
            {"launcher_wide_dma_transfers",brookesia_panel_wide_desktop_draws()},
            {"launcher_cache_ready",!launcher_snapshot.tiles.empty() && !launcher_assets_changed.load()},
            {"launcher_cached_scrolls",launcher_cached_scrolls},
            {"weather_full_row_invalidations",row_cache_full_row_invalidations},
            {"weather_cached_flushes",row_cache_padded_flushes},{"weather_cache_ready",display_rows.valid_rows.all()},
            {"row_cache_ready",display_rows.valid_rows.all()},
            {"row_cache_output_pixels",row_cache_output_pixels},{"row_cache_padded_flushes",row_cache_padded_flushes},
            {"row_cache_batched_frames",row_cache_batched_frames},
            {"refresh_count",refresh_stats.count},{"last_refresh_us",refresh_stats.last_us},
            {"max_refresh_us",refresh_stats.max_us},{"last_strips",refresh_stats.last_strips},
            {"flush_callback_us",refresh_stats.last_flush_us},{"flushed_pixels",refresh_stats.last_pixels},
            {"flush_wait_us",refresh_stats.wait_us},{"forced_refresh_us",forced_us},{"canvases",std::move(canvases)}};
}

bool Display::start(const Config &config)
{
    BROOKESIA_LOG_TRACE_GUARD();

    gesture_data_ = config.gesture_data;

    BROOKESIA_CHECK_FALSE_RETURN(start_display_service(), false, "Failed to start display service");
    BROOKESIA_CHECK_FALSE_RETURN(start_lvgl_display_source(config.lvgl_task_core_id), false, "Failed to start LVGL");
    BROOKESIA_CHECK_FALSE_RETURN(set_active_lvgl_source(), false, "Failed to activate LVGL source");
    BROOKESIA_CHECK_FALSE_RETURN(start_gesture(), false, "Failed to start display gesture");

    if (display_backlight_supported_) {
        auto result = DisplayHelper::call_function_async(
                          DisplayHelper::FunctionId::SetBacklightOnOff, display_output_id_, true
                      );
        BROOKESIA_CHECK_FALSE_RETURN(result, false, "Failed to set backlight on");
    }

    return true;
}

bool Display::start_display_service()
{
    BROOKESIA_LOG_TRACE_GUARD_WITH_THIS();

    BROOKESIA_CHECK_FALSE_RETURN(DisplayHelper::is_available(), false, "Display service is not available");

    display_service_binding_ = service::ServiceManager::get_instance().bind(DisplayHelper::get_name().data());
    BROOKESIA_CHECK_FALSE_RETURN(display_service_binding_.is_valid(), false, "Failed to bind Display service");

    auto outputs_json = DisplayHelper::call_function_sync<boost::json::array>(
                            DisplayHelper::FunctionId::GetOutputs,
                            service::helper::Timeout(DISPLAY_SERVICE_TIMEOUT_MS)
                        );
    BROOKESIA_CHECK_FALSE_RETURN(
        outputs_json.has_value(), false, "Failed to get Display outputs: %1%", outputs_json.error()
    );

    std::vector<DisplayHelper::OutputInfo> outputs;
    BROOKESIA_CHECK_FALSE_RETURN(
        BROOKESIA_DESCRIBE_FROM_JSON(boost::json::value(outputs_json.value()), outputs), false,
        "Failed to parse Display outputs"
    );
    BROOKESIA_CHECK_FALSE_RETURN(!outputs.empty(), false, "No Display output is available");

    const auto &main_output = outputs.front();
    BROOKESIA_CHECK_FALSE_RETURN(
        (main_output.width > 0) && (main_output.height > 0), false,
        "Invalid Display output size: %1%x%2%", main_output.width, main_output.height
    );

    display_output_name_ = main_output.name;
    display_output_id_ = main_output.id;
    display_width_ = main_output.width;
    display_height_ = main_output.height;
    display_backlight_supported_ = main_output.backlight.has_value();
    BROOKESIA_LOGI("Using Display output %1%", main_output);

    return true;
}

bool Display::start_lvgl_display_source(int core_id)
{
    BROOKESIA_LOG_TRACE_GUARD_WITH_THIS();

    gui::lvgl::DisplaySourceConfig config{};
    config.output_name = "";
    config.task_core_id = core_id;
    // Compose a whole screen before the SPI driver sends its short DMA chunks.
    // The previous 32-line buffers exposed every slow software-rendered strip.
    // One PSRAM buffer also releases the two 30 KiB internal draw buffers.
    config.buffer_height = display_height_;
    config.require_double_buffer = false;
    config.buffer_in_psram = true;

    auto &source = LvglDisplaySource::get_instance();
    BROOKESIA_CHECK_FALSE_RETURN(source.start(config), false, "Failed to start LVGL Display source");

    esp_lv_adapter_lock(-1);
    lv_display_add_event_cb(source.display(), round_cached_rows, LV_EVENT_INVALIDATE_AREA, nullptr);
    lv_display_add_event_cb(source.display(), render_event, LV_EVENT_RENDER_START, nullptr);
    lv_display_add_event_cb(source.display(), render_event, LV_EVENT_RENDER_READY, nullptr);
    for (auto code : {LV_EVENT_REFR_START, LV_EVENT_REFR_READY, LV_EVENT_FLUSH_START, LV_EVENT_FLUSH_FINISH,
                      LV_EVENT_FLUSH_WAIT_START, LV_EVENT_FLUSH_WAIT_FINISH}) {
        lv_display_add_event_cb(source.display(), render_event, code, nullptr);
    }
    lv_timer_create(log_render_stats, 5000, nullptr);
    lv_timer_create(update_status_bar,200,nullptr);
    lv_timer_create(maintain_launcher_snapshot,180,nullptr);
    esp_lv_adapter_unlock();

    return true;
}

bool Display::set_active_lvgl_source()
{
    BROOKESIA_LOG_TRACE_GUARD_WITH_THIS();

    auto result = DisplayHelper::call_function_sync(
                      DisplayHelper::FunctionId::SetActiveSourceRole,
                      std::string(),
                      std::string(gui::lvgl::DISPLAY_SOURCE_ROLE),
                      service::helper::Timeout(DISPLAY_SERVICE_TIMEOUT_MS)
                  );
    BROOKESIA_CHECK_FALSE_RETURN(result.has_value(), false, "Failed to activate LVGL source: %1%", result.error());

    return true;
}

bool Display::start_gesture()
{
    BROOKESIA_LOG_TRACE_GUARD_WITH_THIS();

    auto config = gesture_data_;
    config.enabled = true;
    config.detect_period_ms = 16;
    config.release_debounce_ms = 14;
    auto config_json = BROOKESIA_DESCRIBE_TO_JSON(config).as_object();
    auto result = DisplayHelper::call_function_sync(
                      DisplayHelper::FunctionId::SetTouchGestureConfig,
                      static_cast<double>(display_output_id_),
                      config_json,
                      service::helper::Timeout(DISPLAY_SERVICE_TIMEOUT_MS)
                  );
    BROOKESIA_CHECK_FALSE_RETURN(
        result.has_value(), false, "Failed to configure Display touch gesture: %1%", result.error()
    );

    BROOKESIA_LOGI("Display touch gesture enabled for output %1%", display_output_name_);

    return true;
}
