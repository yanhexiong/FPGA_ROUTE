# S9-03 工作区说明

- **所属阶段**：S9（大语言模型）
- **对应题号**：`S9-03`
- **工作区路径**：`s9/03_decoder_layer_sim/`
- **是否需要上板**：不需要（仅需电脑）

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 实验目标

实现带 KV Cache 的单层 Causal Decoder 参考与独立 Q4_0×Q8_0 GEMV 硬件核，完成 cosim 验证

## 背景说明

在单层与单算子粒度把 Q4_0 在线解包乘加、128-bit 突发读取和 KV Cache 增量更新全部验证通过，能省去整网联调时的大量排查时间。

## 实施步骤

1. 基于 S8 的四个 Decoder 算子，补齐带 KV Cache 的单层 Causal Decoder Python 参考，验证整段 prefill、分块 prefill 与逐 token 追加 KV decode 三者逐节点输出一致。
2. 用 Vitis HLS 2023.1 实现针对 Decode 的 Q4_0×Q8_0 单 token GEMV 核（144 字节 / 256 权重紧凑包，双 128-bit HP 口各负责一半输出行，支持多 outstanding burst）。
3. 运行 csim、csynth（250 MHz，WNS ≥ 0）与 xsim cosim（cosim 时注意适当缩小 staging 源码中的 m_axi depth 注解以防仿真数组过大），并在理想与限速 AXI 模型下测出单层模拟读取带宽。

## 验收标准

单层 Causal Decoder 参考验证通过；Q4_0 GEMV 核通过 cosim 且 250 MHz 时序收敛，拿到模拟带宽数据。
