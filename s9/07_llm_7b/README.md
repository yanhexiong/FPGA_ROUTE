# S9-07 工作区说明

- **所属阶段**：S9（大语言模型）
- **对应题号**：`S9-07`（选做）
- **工作区路径**：`s9/07_llm_7b/`
- **是否需要上板**：**需要 FZ5D 开发板上板**

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 实验目标

选做挑战：在 FZ5D 8 GB 内存下设计 7B INT4 短上下文推理方案（高地址 DDR 窗口改造与多 HP 仲裁）

## 背景说明

FZ5D 的 8 GB 内存让短上下文 7B INT4 在 Linux 下具备容量条件，但需要攻克低 2 GiB 寻址墙与严格内存管理，适合作为高阶研究课题。

## 实施步骤

1. 用任务 1 的预算脚本核算 7B INT4（约 3.8 GiB 权重）加 Linux、短上下文 KV 与 scratch 的内存分布，确认不触发 OOM。
2. 改造硬件平台与驱动：扩宽 AXI 主口地址位宽以访问高 6 GiB 区间（DDR_HIGH），更新 64 位地址寄存器、设备树预留内存与驱动 DMA mask，同时核对 FFN K 维（如 18,944）分组上限。
3. 对照 DATE'25（Li et al. KV260 裸机 4.9 tok/s）与 Hummingbird（KV260 4.8 tok/s）的评测条件，分析 FZ5D Linux 路线下的实测速度、带宽利用率与差距原因。

## 验收标准

完成 7B 高地址数据通路改造与容量/带宽实测报告（理论上限约 4.8 tok/s，论文级参考 4.0–4.8 tok/s）。

## 参考资料

- [Li et al., Pushing up to the Limit of Memory Bandwidth and Capacity Utilization for Efficient LLM Decoding on Embedded FPGA, DATE 2025](https://arxiv.org/abs/2502.10659)：KV260（同 19.2 GB/s DDR4）裸机跑 Llama2-7B 4.9 tok/s（84.5% 带宽利用率）
