# S5-05 工作区说明

- **所属阶段**：S5（嵌入式 Linux 与系统集成）
- **对应题号**：`S5-05`（选做）
- **工作区路径**：`s5/05_pynq_overlay/`
- **是否需要上板**：**需要 FZ5D 开发板上板**

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 实验目标

选做：参考 KV260 为 FZ5D 适配 PYNQ Overlay Python 运行环境

## 背景说明

PYNQ 可以简化 Python 调用硬件的流程，但 FZ5D 不在官方支持列表中，需要自行维护适配。

## 实施步骤

1. 阅读 PYNQ Overlay 与硬件元数据（.hwh / .bit）加载机制，确认与 FZ5D 设备树、FPGA Manager 和 Python 版本的兼容性。
2. 在 FZ5D 镜像中移植并验证 pynq 加载一次简单的 AXI-Lite 或 DMA overlay。

## 验收标准

在 FZ5D 上通过 Python Overlay 对象成功加载比特流并读写寄存器。

## 参考资料

- [PYNQ Overlay 文档](https://pynq.readthedocs.io/en/latest/pynq_libraries/overlay.html)：Overlay API 与 .hwh 解析原理
