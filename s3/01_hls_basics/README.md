# S3-01 工作区说明

- **所属阶段**：S3（HLS 高层次综合）
- **对应题号**：`S3-01`
- **工作区路径**：`s3/01_hls_basics/`
- **是否需要上板**：不需要（仅需电脑）

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 实验目标

跑通三组基础 HLS 对照实验（Loop Pipeline、Array Partition、Dataflow），量化对比去掉 pragma 前后的延迟、II 与资源

## 背景说明

先通过简短示例看清每个 pragma 改变了什么硬件结构，再编写完整算子。注意官方 Xilinx/Vitis-HLS-Introductory-Examples 的 2023.1 tag 中不含顶层 Array/ 目录，数组分区需用独立小例完成对照。

## 实施步骤

1. 克隆 https://github.com/Xilinx/Vitis-HLS-Introductory-Examples 并切到 2023.1 tag，运行其中的 Pipelining/Loops/pipelined_loop/run_hls.tcl 与 Task_level_Parallelism/Control_driven/Channels/simple_fifos/run_hls.tcl。
2. 自建一个简短的数组并行读取程序作为 ARRAY_PARTITION 对照，并在 Tcl 脚本中加入 config_array_partition -throughput_driven off，防止 2023.1 自动分区掩盖基线的端口冲突。
3. 三组实验均在 xczu5ev-sfvc784-1-i、4 ns（250 MHz）条件下运行“无 pragma 基线”和“优化版”，通过 csim、csynth 与 cosim，记录延迟、循环 II、DSP 与 BRAM 变化。

## 验收标准

三组对照均通过 csim/csynth/cosim，能说清 PIPELINE、ARRAY_PARTITION、DATAFLOW 各自解决哪类瓶颈（参考预期：partition 基线 II 从 4 降至 1，三组延迟均降低约 1.5–3 倍）。

## 参考资料

- [Xilinx/Vitis-HLS-Introductory-Examples（2023.1 tag）](https://github.com/Xilinx/Vitis-HLS-Introductory-Examples/tree/2023.1)：确认实际目录路径，避免查找不存在的 Array/ 目录
- [AMD UG1399（2023.1）：config_array_partition](https://docs.amd.com/r/2023.1-English/ug1399-vitis-hls/config_array_partition)：关闭自动分区以复现清晰对照
