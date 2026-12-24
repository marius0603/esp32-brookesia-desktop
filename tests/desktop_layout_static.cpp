#include "../platform/super_s3_216/main/modules/device_modes/desktop_layout.hpp"

static_assert(desktop_layout::count == 3);
static_assert(!desktop_layout::valid(-1) && !desktop_layout::valid(3));
static_assert(desktop_layout::valid(0) && desktop_layout::valid(1) && desktop_layout::valid(2));
static_assert(desktop_layout::migrate(0) == 2);
static_assert(desktop_layout::migrate(1) == 1);
static_assert(desktop_layout::migrate(2) == 0);
static_assert(desktop_layout::migrate(3) == 1);
static_assert(desktop_layout::migrate(4) == 1);
static_assert(desktop_layout::migrate(5) == 2);
static_assert(desktop_layout::migrate(255) == 0);
