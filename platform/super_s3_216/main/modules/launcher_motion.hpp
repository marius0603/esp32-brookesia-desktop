#pragma once

#include <algorithm>
#include <cstdint>

namespace launcher_motion {

// Leave time for a few frames on a full turn but shorten small corrections.
constexpr uint32_t snap_ms(int32_t delta, int32_t width)
{
    const int32_t page = std::max(width, int32_t{1});
    const int32_t distance = std::clamp(delta, -page, page);
    return 100U + 140U * static_cast<uint32_t>(distance < 0 ? -distance : distance) / page;
}

} // namespace launcher_motion
