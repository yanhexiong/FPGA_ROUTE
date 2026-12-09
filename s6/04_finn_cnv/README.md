# S6-04 工作区说明

- **所属阶段**：S6（分类模型）
- **对应题号**：`S6-04`
- **工作区路径**：`s6/04_finn_cnv/`
- **是否需要上板**：不需要（仅需电脑）

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 实验目标

工具练习 B：跑通 FINN 官方 CIFAR-10 CNV 示例，明确记录 QONNX 图变换、RTL 仿真与综合报告停点

## 背景说明

FINN 是低比特数据流编译器的代表。观察它如何将 ONNX 图逐步改写为流式硬件节点，有助于理解硬件编译器的基本思路。

## 实施步骤

1. 按 FINN 官方 Getting Started 固定环境或容器版本，获取 CIFAR-10 CNV（W1A1 或 W2A2）示例。
2. 将验收停点定在 QONNX 图变换、流式化（streamlining）、转 HLS/RTL 节点、RTL 仿真及综合资源报告（不必强行适配 FZ5D PYNQ bitfile）。
3. 对比 FINN 逐层独占硬件的数据流模式与自研复用型 GEMM 引擎在权重存储与模型切换灵活性上的特点。

## 验收标准

跑通 FINN CNV 到仿真与综合报告停点，写清数据流架构与覆盖层（Overlay）架构各自的适用范围。

## 参考资料

- [FINN Getting Started](https://finn.readthedocs.io/en/latest/getting_started.html)：环境配置与容器化构建说明
- [FINN Example Networks（CNV）](https://github.com/Xilinx/finn/blob/main/docs/finn/example_networks.rst)：CIFAR-10 CNV 示例与预期停点
- [Umuroglu et al., FINN, FPGA 2017](https://arxiv.org/abs/1612.07119)：数据流架构代表论文
