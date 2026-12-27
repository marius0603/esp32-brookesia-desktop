#pragma once

#include <cstddef>
#include <cstdint>

namespace voice_playout {

// XiaoZhi requests 60 ms Opus packets. Keep the existing compressed FIFO, with
// a bounded wait even if a server chooses a different packet duration.
struct Playout {
    static constexpr size_t initial_packets = 10;
    static constexpr size_t refill_packets = 6;
    static constexpr int64_t initial_limit_us = 600000;
    static constexpr int64_t refill_limit_us = 360000;
    static constexpr int64_t starvation_us = 90000;
    static constexpr int64_t drain_us = 180000;

    int64_t first_packet_us = -1;
    int64_t last_packet_us = -1;
    int64_t last_write_us = -1;
    int64_t refill_since_us = -1;
    uint32_t max_packet_gap_ms = 0;
    uint32_t max_write_gap_ms = 0;
    uint32_t prefill_ms = 0;
    uint32_t refills = 0;
    uint32_t peak_packets = 0;
    uint32_t writes = 0;

    static void peak(uint32_t &value, int64_t elapsed_us) {
        const auto ms = static_cast<uint32_t>(elapsed_us / 1000);
        if (ms > value) value = ms;
    }

    void received(int64_t now, size_t depth) {
        if (first_packet_us < 0) first_packet_us = now;
        if (last_packet_us >= 0) peak(max_packet_gap_ms, now - last_packet_us);
        last_packet_us = now;
        if (depth > peak_packets) peak_packets = static_cast<uint32_t>(depth);
    }

    bool readable(int64_t now, size_t depth, bool stopped) {
        if (!depth) {
            // A momentarily empty queue is normal with paced 60 ms packets.
            if (!stopped && writes && refill_since_us < 0 && now - last_write_us >= starvation_us) {
                refill_since_us = now;
                ++refills;
            }
            return false;
        }
        // The control channel can report STOP while the FIFO still has audio.
        // Never hold a short answer or the tail for a target it cannot reach.
        if (stopped) return true;
        if (!writes) return depth >= initial_packets || now - first_packet_us >= initial_limit_us;
        return refill_since_us < 0 || depth >= refill_packets || now - refill_since_us >= refill_limit_us;
    }

    void written(int64_t now) {
        if (writes) peak(max_write_gap_ms, now - last_write_us);
        ++writes;
        last_write_us = now;
        refill_since_us = -1;
    }

    bool drained(int64_t now, size_t depth, bool speaking) const {
        return writes && !speaking && !depth && now - last_write_us >= drain_us;
    }
};

} // namespace voice_playout
