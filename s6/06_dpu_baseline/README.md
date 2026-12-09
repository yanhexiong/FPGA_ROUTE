# S6-06 工作区说明

- **所属阶段**：S6（分类模型）
- **对应题号**：`S6-06`（选做）
- **工作区路径**：`s6/06_dpu_baseline/`
- **是否需要上板**：**需要 FZ5D 开发板上板**

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 实验目标

选做基线：在版本锁定栈（Vivado 2023.1 + Linux 6.1 / Vitis AI 3.5）上为 FZ5D 集成 DPUCZDX8G（如混合存储版 B3136），跑通分类基线并与自研对比

## 背景说明

做论文基线对比或工业栈评估时，Vitis AI DPU 是常见参照。由于 DPU 绑定独立内核版本，建议另备一张 TF 卡运行，不干扰主线镜像。

## 实施步骤

1. 核对 AMD Vitis AI 3.5 兼容表与 PG338 资源表，选用符合 FZ5D 64 URAM 约束的 DPU 配置（建议参考 KV260 的混合存储版 B3136：44 URAM + 67 BRAM），确认双倍频时钟、中断与 HP 连接并完成布线。
2. 按 Vitis AI 3.5 系统集成文档构建配套 Linux 6.1 + XRT/zocl + VART 镜像，导出 arch.json。
3. 使用 Vitis AI 量化编译器生成对应 fingerprint 的 .xmodel，在 FZ5D 上跑通同一分类模型，按任务 6 相同口径记录精度、延迟、功耗与资源。

## 验收标准

FZ5D 上 DPU 跑通分类模型，并给出同模型、同口径的 DPU 与自研方案对比表。

## 参考资料

- [AMD PG338：DPUCZDX8G Resource Utilization & Config](https://docs.amd.com/r/en-US/pg338-dpu/Resource-Utilization)：核对各配置 DSP/BRAM/URAM 占用，避开超 64 URAM 配置
- [AMD Vitis AI 3.5 版本兼容表与系统集成指南](https://xilinx.github.io/Vitis-AI/3.5/html/docs/workflow-system-integration.html)：锁定工具链、内核与 VART 版本
- [KV260 Smart Camera 硬件架构参考](https://xilinx.github.io/kria-apps-docs/kv260/2021.1/build/html/docs/smartcamera/docs/hw_arch_accel.html)：同芯片 XCZU5EV 上混合存储版 B3136 与时钟设计参考
