// Run against the same LVGL 9.5 source and configuration as the host test library.
#include "control_touch.hpp"
#include <cassert>
#include <cstdio>

using namespace esp_brookesia::gui::lvgl;
static lv_indev_t *pointer;
static lv_indev_data_t sample{};
static int clicks, releases, changes;

static void point(int x, int y, bool down = true)
{
    lv_tick_inc(16);
    sample.point = {x, y};
    sample.state = down ? LV_INDEV_STATE_PRESSED : LV_INDEV_STATE_RELEASED;
    sample.timestamp = lv_tick_get();
    lv_indev_read(pointer);
}

static void settle()
{
    for (int i = 0; i < 50; ++i) {
        lv_tick_inc(20);
        lv_timer_handler();
    }
}

static void watch(lv_obj_t *object, TouchGuard &guard)
{
    install_touch_guard(object, guard);
    lv_obj_add_event_cb(object, [](lv_event_t *e) {
        if (lv_event_get_code(e) == LV_EVENT_RELEASED) ++releases;
        if (lv_event_get_code(e) == LV_EVENT_VALUE_CHANGED) ++changes;
        if (lv_event_get_code(e) == LV_EVENT_CLICKED) ++clicks;
    }, LV_EVENT_ALL, nullptr);
}

int main()
{
    lv_init();
    auto *display = lv_display_create(480, 480);
    static uint16_t pixels[480*48];
    lv_display_set_buffers(display, pixels, nullptr, sizeof(pixels), LV_DISPLAY_RENDER_MODE_PARTIAL);
    lv_display_set_flush_cb(display, [](lv_display_t *d, const lv_area_t *, uint8_t *) { lv_display_flush_ready(d); });
    pointer = lv_indev_create();
    lv_indev_set_type(pointer, LV_INDEV_TYPE_POINTER);
    lv_indev_set_mode(pointer, LV_INDEV_MODE_EVENT);
    lv_indev_set_read_cb(pointer, [](lv_indev_t *, lv_indev_data_t *data) { *data = sample; });
    auto *page = lv_obj_create(lv_screen_active());
    lv_obj_remove_style_all(page);
    lv_obj_set_size(page, 480, 480);
    lv_obj_add_flag(page, LV_OBJ_FLAG_SCROLLABLE);
    lv_obj_remove_flag(page, LV_OBJ_FLAG_SCROLL_MOMENTUM);
    auto *slider = lv_slider_create(page);
    auto *button = lv_button_create(page);
    auto *toggle = lv_switch_create(page);
    auto *dropdown = lv_dropdown_create(page);
    auto *footer = lv_obj_create(page);
    lv_obj_set_pos(slider, 40, 100);
    lv_obj_set_size(slider, 300, 34);
    lv_obj_set_pos(button, 30, 190);
    lv_obj_set_size(button, 380, 68);
    lv_obj_set_pos(toggle, 30, 300);
    lv_obj_set_size(toggle, 90, 50);
    lv_obj_set_pos(dropdown, 40, 380);
    lv_obj_set_size(dropdown, 330, 64);
    lv_obj_set_pos(footer, 0, 1000);
    TouchGuard guards[4];
    watch(slider, guards[0]);
    const auto handlers = lv_obj_get_event_count(page);
    watch(button, guards[1]);
    watch(toggle, guards[2]);
    watch(dropdown, guards[3]);
    assert(handlers == lv_obj_get_event_count(page));
    assert(lv_obj_get_scroll_dir(page) == LV_DIR_VER);
    assert(lv_obj_has_flag(page, LV_OBJ_FLAG_SCROLL_MOMENTUM));
    lv_obj_update_layout(page);
    settle();

    point(140, 230); point(143, 226); point(143, 226, false);
    assert(clicks == 1 && releases == 1);
    point(140, 230); point(147, 230); point(140, 230); point(140, 230, false);
    assert(clicks == 1 && releases == 1);
    point(48, 320); point(48, 312); point(48, 312, false);
    assert(!lv_obj_has_state(toggle, LV_STATE_CHECKED) && !changes);
    point(48, 320); point(48, 320, false);
    assert(lv_obj_has_state(toggle, LV_STATE_CHECKED) && changes == 1);
    point(120, 410); point(126, 402); point(126, 402, false);
    assert(!lv_dropdown_is_open(dropdown));

    point(100, 115); point(210, 117); point(275, 123); point(275, 123, false);
    const int value = lv_slider_get_value(slider);
    assert(value > 70 && value < 85 && lv_obj_get_scroll_y(page) == 0);
    const int before = releases;
    point(100, 115); point(107, 107); point(109, 88); point(113, 56); point(113, 56, false);
    assert(lv_obj_get_scroll_y(page) > 0 && lv_slider_get_value(slider) == value && releases == before);
    settle();
    lv_obj_scroll_to_y(page, 0, LV_ANIM_OFF);
    settle();

    // Interrupt a real LVGL throw with a press on a button still moving
    // under the finger. A new tap at rest must work with no fixed delay.
    const int taps = clicks;
    point(145, 225); point(145, 205); point(146, 174); point(147, 140);
    point(147, 140, false);
    assert(pointer->pointer.scroll_throw_vect.y < 0 && pointer->pointer.scroll_throw_vect.y >= -26);
    assert(lv_indev_get_scroll_obj(pointer) == page);
    int target = 222 - lv_obj_get_scroll_y(page);
    point(140, target); point(140, target, false);
    assert(clicks == taps && !lv_obj_has_state(button, LV_STATE_PRESSED));
    target = 222 - lv_obj_get_scroll_y(page);
    point(140, target); point(140, target, false);
    assert(clicks == taps + 1);
    lv_obj_scroll_to_y(page, 0, LV_ANIM_OFF);
    settle();

    point(140, 220); point(145, 194); point(145, 158); point(145, 158, false);
    const auto lifted = lv_obj_get_scroll_y(page);
    settle();
    const auto coast = lv_obj_get_scroll_y(page) - lifted;
    assert(coast > 0 && coast <= 230 && !lv_obj_is_scrolling(page));
    assert(!lv_obj_get_scroll_x(page));

    // The shortcut panel lives on a fixed page. A vertical stroke cannot
    // rely on an ancestor taking ownership of the scroll.
    lv_obj_scroll_to_y(page, 0, LV_ANIM_OFF);
    lv_obj_remove_flag(page, LV_OBJ_FLAG_SCROLLABLE);
    lv_obj_remove_flag(lv_screen_active(), LV_OBJ_FLAG_SCROLLABLE);
    settle();
    const int fixed = releases;
    point(260, 115); point(256, 124); point(190, 160); point(110, 117); point(110, 117, false);
    assert(lv_slider_get_value(slider) == value && releases == fixed);
    point(120, 115); point(120, 115, false);
    assert(lv_slider_get_value(slider) < 33 && releases == fixed + 1);
    point(100, 115); point(265, 116); point(280, 116, false);
    assert(lv_slider_get_value(slider) > 75 && releases == fixed + 2);
    const int final_taps = clicks;
    point(145, 215); point(145, 275); point(145, 313); point(145, 313, false);
    assert(clicks == final_taps && !lv_obj_has_flag(button, LV_OBJ_FLAG_PRESS_LOCK));
    point(140, 212); point(140, 212, false);
    assert(clicks == final_taps + 1);
    lv_indev_delete(pointer);
    lv_display_delete(display);
    lv_deinit();
    std::printf("LVGL touch replay passed. Scroll after release: %d px.\n", int(coast));
}
