// S3-01 实验 3：ARRAY_PARTITION 端口冲突与分区对照
// 本文件由实验者学习与对照；优化指令可在 run_hls.tcl 的 sol_opt 中添加（或直接在此加 pragma）。
#include "array_partition.h"

void array_partition(const int in[N], int out[N]) {
    int buf[N];

    // 第一步：将输入数据载入片上缓冲 buf[0..63]（单口顺序写入，II = 1）
LOAD:
    for (int i = 0; i < N; ++i) {
#pragma HLS PIPELINE II=1
        buf[i] = in[i];
    }

    // 第二步：每次迭代将 TAP 循环完全展开，同拍并行读取 8 个连续元素做加权累加
    // 未对 buf 分区时，双口 BRAM 每拍仅提供 2 个读口，8 次读取将被迫拆成 4 拍（II = 4）
COMPUTE:
    for (int i = 0; i < N; ++i) {
#pragma HLS PIPELINE II=1
        int acc = 0;
        int base = (i * K) & (N - 1);
        int group = i >> 3;
    TAP:
        for (int k = 0; k < K; ++k) {
#pragma HLS UNROLL
            acc += buf[base + k] * (group + k + 1);
        }
        out[i] = acc;
    }
}
