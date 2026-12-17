// S3-01 实验 3 自动验收 testbench：不得修改。
#include "array_partition.h"
#include <iostream>

int main() {
    int in[N];
    int out[N];

    for (int i = 0; i < N; ++i) {
        in[i] = (i * 7 - 19);
        out[i] = 0;
    }

    array_partition(in, out);

    int errors = 0;
    for (int i = 0; i < N; ++i) {
        int base = (i * K) & (N - 1);
        int group = i >> 3;
        int expected = 0;
        for (int k = 0; k < K; ++k) {
            expected += in[base + k] * (group + k + 1);
        }
        if (out[i] != expected) {
            std::cout << "FAIL idx=" << i << " got=" << out[i]
                      << " expected=" << expected << std::endl;
            ++errors;
        }
    }

    if (errors != 0) {
        std::cout << "FAIL array_partition errors=" << errors << std::endl;
        return 1;
    }

    std::cout << "PASS array_partition N=" << N << " K=" << K << std::endl;
    return 0;
}
