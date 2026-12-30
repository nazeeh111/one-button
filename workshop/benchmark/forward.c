/* Enumerate every assignment to the reachable cells in a tiny rule table.
   The caller supplies geometry and the variable mask, never an expected
   answer. Each bit of the result is one successive, row-major output. */
#include <inttypes.h>
#include <stdint.h>
#include <stdio.h>

int main(void) {
    unsigned width, height, wrap, seed, fixed, set;
    uint64_t mask;
    while (scanf("%u%u%u%u%u%u%" SCNu64, &width, &height, &wrap, &seed, &fixed, &set, &mask) == 7) {
        if (width < 1 || width > 3 || height < 2 || height > 4 ||
            width * (height - 1) > 6 || wrap > 1 || seed >= (1u << width) ||
            fixed >= (1u << (width * (height - 1))) || (set & ~fixed)) return 2;
        unsigned steps = width * (height - 1);
        uint64_t counts[64] = {0};
        /* Establish each predecessor dependency independently from the
           completed prefix. Missing neighbors use position 31, always zero. */
        unsigned left[6], center[6], right[6], earlier[6], flags[6];
        for (unsigned pos = 0; pos < steps; ++pos) {
            unsigned x = pos % width;
            left[pos] = x ? pos - 1 : wrap ? pos + width - 1 : 31;
            right[pos] = x + 1 < width ? pos + 1 : wrap ? pos + 1 - width : 31;
            center[pos] = pos;
            earlier[pos] = pos >= width ? pos - width : 31;
            flags[pos] = 16 * (x == 0 || x + 1 == width) + 32 * (1 - ((pos / width) & 1));
        }
        uint64_t rule = 0;
        do {
            unsigned grid = seed;
            for (unsigned pos = 0; pos < steps; ++pos) {
                unsigned value = (set >> pos) & 1;
                if (!((fixed >> pos) & 1)) {
                    unsigned k = flags[pos] + ((grid >> left[pos]) & 1)
                        + 2 * ((grid >> center[pos]) & 1) + 4 * ((grid >> right[pos]) & 1)
                        + 8 * ((grid >> earlier[pos]) & 1);
                    if (!((mask >> k) & 1)) return 3;
                    value = (unsigned)((rule >> k) & 1);
                }
                grid |= value << (pos + width);
            }
            counts[grid >> width]++;
            /* Unsigned subtraction wraps. Only mask positions can advance. */
            rule = (rule - mask) & mask;
        } while (rule != 0);
        for (unsigned j = 0; j < (1u << steps); ++j)
            printf("%" PRIu64 "%c", counts[j], j + 1 == (1u << steps) ? '\n' : ' ');
        if (fflush(stdout)) return 4;
    }
    return feof(stdin) ? 0 : 5;
}
