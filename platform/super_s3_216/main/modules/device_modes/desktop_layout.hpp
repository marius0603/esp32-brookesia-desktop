#pragma once

#include <cstdint>

namespace desktop_layout {
inline constexpr int count = 3;
inline constexpr bool valid(int id) { return id >= 0 && id < count; }

// Keep the old NVS key intact for rollback. New indices have different meanings.
inline constexpr uint8_t migrate(uint8_t old)
{
    switch (old) {
    case 0: case 5: return 2; // cream and brown -> amber
    case 1: case 3: case 4: return 1; // cyber, navy and violet -> coast
    default: return 0; // moss or an unknown value
    }
}
}
