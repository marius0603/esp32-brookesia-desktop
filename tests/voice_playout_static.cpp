// Run on a host compiler without ESP-IDF or a live XiaoZhi connection.
#include "../platform/super_s3_216/main/modules/voice_assistant/voice_playout.hpp"
#include <cassert>
#include <cstdio>

using voice_playout::Playout;

static Playout simulate(bool buffered) {
    // At 1.8 s, 3.6 s and 5.4 s, packets are held back then burst in together.
    Playout p;
    size_t next = 0, depth = 0;
    for (int tick = 0; tick < 150 && p.writes < 120; ++tick) {
        const int64_t now = tick * 60000LL;
        while (next < 120) {
            const int i = static_cast<int>(next);
            const int arrival = i >= 30 && i % 30 < 5 ? i - i % 30 + 5 : i;
            if (tick < arrival) break;
            p.received(now, ++depth);
            ++next;
        }
        if (buffered ? p.readable(now, depth, next == 120) : depth != 0) {
            assert(depth);
            if (!p.writes) assert(tick == (buffered ? 9 : 0));
            --depth;
            p.written(now);
        }
    }
    assert(p.writes == 120 && depth == 0 && p.max_packet_gap_ms == 360);
    return p;
}

static void slow_decode() {
    // All compressed packets arrive on time. Once, decoding is unable to
    // publish a PCM frame for three ticks. A ready PCM queue hides the stall.
    Playout p;
    size_t pcm = 0, pending = 0;
    for (int tick = 0; tick < 69; ++tick) {
        const int64_t now = tick * 60000LL;
        if (tick < 60) p.received(now, ++pending);
        if (tick < 30 || tick >= 33) {
            pcm += pending;
            pending = 0;
        }
        if (tick >= 30 && tick < 33) assert(pcm > 0);
        if (p.readable(now, pcm, tick >= 60)) {
            --pcm;
            p.written(now);
        }
    }
    assert(!pcm && !pending && p.writes == 60);
    assert(p.max_packet_gap_ms == 60 && p.max_write_gap_ms == 60 && p.refills == 0);
}

int main() {
    slow_decode();
    const auto direct = simulate(false);
    const auto smooth = simulate(true);
    assert(direct.max_write_gap_ms == 360);
    assert(smooth.max_write_gap_ms == 60 && smooth.refills == 0);
    std::printf("360 ms delivery gaps, 120 frames: direct %u ms, buffered %u ms\n",
                direct.max_write_gap_ms, smooth.max_write_gap_ms);

    Playout p;
    assert(!p.readable(0, 0, true));
    p.received(0, 1);
    assert(!p.readable(599999, 1, false));
    assert(p.readable(600000, 1, false)); // limit startup for a sparse stream
    assert(p.readable(1000, 1, true));   // STOP releases even a one-frame answer
    p.written(10000);
    assert(!p.drained(190000, 0, true));
    assert(!p.drained(190000, 1, false));
    assert(!p.drained(189999, 0, false));
    assert(p.drained(190000, 0, false));
    assert(!p.readable(90000, 0, false) && p.refills == 0);
    assert(!p.readable(100000, 0, false) && p.refills == 1);
    assert(!p.readable(120000, 0, false) && p.refills == 1);
    p.received(140000, 1);
    assert(!p.readable(140000, 1, false));
    assert(p.readable(140000, 1, true));
    assert(p.readable(160000, 6, false));
    assert(!p.readable(459999, 5, false));
    assert(p.readable(460000, 1, false));
    p.written(470000);
    assert(p.readable(480000, 1, false));
    p = {};
    assert(!p.refills && !p.writes && !p.peak_packets && !p.max_write_gap_ms);
    assert(!p.drained(999999, 0, false));
}
