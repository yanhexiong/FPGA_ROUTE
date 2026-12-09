# S8-01 工作区说明

- **所属阶段**：S8（Transformer 与多模态）
- **对应题号**：`S8-01`
- **工作区路径**：`s8/01_fixed_nonlinear/`
- **是否需要上板**：不需要（仅需电脑）

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 实验目标

用 Vitis HLS 实现定点版 softmax、LayerNorm 与 GELU（含极值/零方差/全遮挡保护），做误差扫描并过 cosim

## 背景说明

先把三个独立非线性算子的数值精度、异常边界和资源占用测清楚，再拼入完整 Transformer 网络。

## 实施步骤

1. 固定各算子的定点格式（如 ap_fixed）与异常保护规则：softmax 做 x − max(x) 并处理全遮挡；LayerNorm 固定高精度 epsilon 并保护零方差；GELU 明确对齐 exact 或 tanh 版本。
2. 先用 Python 扫描查表点数、分段区间与位宽，统计最大绝对误差、MAE 与 RMSE，选出精度和资源均衡的方案。
3. 用 Vitis HLS 2023.1 实现三个算子，在 xczu5ev-sfvc784-1-i / 4 ns 下跑通 csim、csynth 与 cosim，记录 LUT/FF/DSP/BRAM 与延迟。

## 验收标准

三个定点算子均通过含极值与全遮挡用例的 cosim，整理出误差扫描表与 HLS 资源/延迟表。

## 参考资料

- [Kim et al., I-BERT: Integer-only BERT Quantization, ICML 2021](https://proceedings.mlr.press/v139/kim21d.html)：全整数化 softmax / GELU / LayerNorm 算法细节
