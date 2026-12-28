#include "launcher_swipe.hpp"
#include "../platform/super_s3_216/main/modules/launcher_motion.hpp"

using esp_brookesia::system::super::LauncherSwipe;

constexpr int page_width = 372;

constexpr bool slow_drag_uses_distance()
{
    LauncherSwipe swipe;
    swipe.begin();
    for (uint32_t time_ms = 20; time_ms <= 500; time_ms += 20) {
        swipe.update(-static_cast<float>(time_ms) * 0.2F, 0, time_ms);
    }
    swipe.update(-100, 0, 520);
    swipe.update(-100, 0, 540);
    return swipe.dragging() && swipe.page_delta(-100, page_width, 600) == 1;
}

constexpr bool same_distance_needs_a_flick()
{
    LauncherSwipe swipe;
    swipe.begin();
    for (uint32_t time_ms = 20; time_ms <= 240; time_ms += 20) {
        swipe.update(static_cast<float>(time_ms) * 0.1F, 0, time_ms);
    }
    if (swipe.page_delta(24, page_width, 300) != 0) {
        return false;
    }

    swipe.begin();
    swipe.update(24, 0, 20);
    return swipe.dragging() && swipe.page_delta(24, page_width, 80) == -1;
}

constexpr bool recent_reversal_cancels_a_page_turn()
{
    LauncherSwipe swipe;
    swipe.begin();
    swipe.update(-40, 0, 20);
    swipe.update(-95, 0, 40);
    swipe.update(-110, 0, 60);
    if (swipe.page_delta(-110, page_width, 120) != 1) {
        return false;
    }

    swipe.update(-96, 0, 80);
    return swipe.page_delta(-96, page_width, 140) == 0;
}

constexpr bool held_or_stale_flick_does_not_turn()
{
    LauncherSwipe swipe;
    swipe.begin();
    swipe.update(-30, 0, 20);
    if (swipe.page_delta(-30, page_width, 80) != 1 ||
            swipe.page_delta(-30, page_width, 140) != 0) {
        return false;
    }

    for (uint32_t time_ms = 40; time_ms <= 100; time_ms += 20) {
        swipe.update(-30, 0, time_ms);
    }
    return swipe.page_delta(-30, page_width, 160) == 0;
}

constexpr bool tap_vertical_and_consecutive_swipes()
{
    LauncherSwipe swipe;
    swipe.begin();
    swipe.update(3, 2, 20);
    if (swipe.dragging() || swipe.page_delta(3, page_width, 80) != 0) {
        return false;
    }

    swipe.begin();
    swipe.update(20, 80, 20);
    if (swipe.dragging()) {
        return false;
    }

    swipe.begin();
    swipe.update(-25, 0, 20);
    if (!swipe.dragging() || swipe.page_delta(-25, page_width, 80) != 1) {
        return false;
    }

    swipe.begin();
    if (swipe.dragging()) {
        return false;
    }
    swipe.update(25, 0, 20);
    return swipe.dragging() && swipe.page_delta(25, page_width, 80) == -1;
}

static_assert(slow_drag_uses_distance());
static_assert(same_distance_needs_a_flick());
static_assert(recent_reversal_cancels_a_page_turn());
static_assert(held_or_stale_flick_does_not_turn());
static_assert(tap_vertical_and_consecutive_swipes());

constexpr bool square_launcher_both_directions()
{
    for (const int width : {436, 440}) {
        for (const int sign : {-1, 1}) {
            LauncherSwipe swipe;
            swipe.begin();
            swipe.update(sign * 24, 5, 20);
            swipe.update(sign * 24, 5, 40);
            if (swipe.page_delta(sign * 24, width, 80) != -sign) return false;
            swipe.update(sign * 24, 5, 60);
            if (swipe.page_delta(sign * 24, width, 100) != 0) return false;

            swipe.begin();
            swipe.update(sign * 90, 8, 460);
            if (swipe.page_delta(sign * 90, width, 520) != -sign) return false;
            swipe.update(sign * 88, 8, 480);
            if (swipe.page_delta(sign * 88, width, 540) != -sign) return false;
            swipe.update(sign * 74, 8, 500);
            if (swipe.page_delta(sign * 74, width, 560) != 0) return false;

            swipe.begin();
            swipe.update(sign * 9, 0, 10);
            if (swipe.dragging()) return false;
            swipe.update(sign * 15, 0, 20);
            if (swipe.page_delta(sign * 15, width, 80)) return false;
            swipe.begin();
            swipe.update(sign * 40, 85, 20);
            if (swipe.dragging() || swipe.page_delta(sign * 40, width, 80)) return false;
        }
    }
    return true;
}

static_assert(square_launcher_both_directions());

constexpr bool release_sample_traces()
{
    for (const int width : {436, 440}) {
        for (const int sign : {-1, 1}) {
            LauncherSwipe swipe;
            // A short 16 ms flick with lift-off wobble still changes page.
            swipe.begin();
            swipe.update(sign*24, 2, 16);
            swipe.update(sign*21, 2, 32);
            if (swipe.page_delta(sign*21, width, 64) != -sign) return false;
            // The same displacement after resting must snap back.
            swipe.update(sign*21, 2, 48);
            if (swipe.page_delta(sign*21, width, 80)) return false;
            // A deliberate pull-back in two small steps cancels the fling.
            swipe.begin();
            swipe.update(sign*40, 0, 16);
            swipe.update(sign*37, 0, 32);
            swipe.update(sign*34, 0, 48);
            if (swipe.page_delta(sign*34, width, 80)) return false;
            // A vertical movement that drifts diagonally must not page.
            swipe.begin();
            swipe.update(sign*2, 23, 16);
            swipe.update(sign*115, 77, 80);
            if (swipe.page_delta(sign*115, width, 112)) return false;
            // Slow drift followed by a 2 px sample one millisecond later.
            swipe.begin();
            swipe.update(sign*18, 0, 240);
            swipe.update(sign*20, 0, 241);
            if (swipe.page_delta(sign*20, width, 273)) return false;
            // An untrustworthy velocity sample cannot override distance.
            swipe.begin();
            swipe.update(sign*30, 2, 16);
            swipe.update(sign*50, 2, 100);
            if (swipe.page_delta(sign*50, width, 132)) return false;
            swipe.update(sign*95, 2, 200);
            if (swipe.page_delta(sign*95, width, 232) != -sign) return false;
        }
    }
    return true;
}
static_assert(release_sample_traces());
static_assert(launcher_motion::snap_ms(0, 440) == 100);
static_assert(launcher_motion::snap_ms(-32, 440) == launcher_motion::snap_ms(32, 440));
static_assert(launcher_motion::snap_ms(32, 440) < launcher_motion::snap_ms(220, 440));
static_assert(launcher_motion::snap_ms(220, 440) == 170);
static_assert(launcher_motion::snap_ms(900, 440) == 240);
static_assert(launcher_motion::snap_ms(-1, 0) == 240);
