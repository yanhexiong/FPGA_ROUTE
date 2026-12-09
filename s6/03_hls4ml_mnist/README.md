# S6-03 工作区说明

- **所属阶段**：S6（分类模型）
- **对应题号**：`S6-03`
- **工作区路径**：`s6/03_hls4ml_mnist/`
- **是否需要上板**：不需要（仅需电脑）

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 实验目标

工具练习 A：用 hls4ml（Vitis 后端）将 MNIST MLP 转为 HLS 工程，完成 csim 与 csynth/cosim

## 背景说明

了解开源编译框架如何把模型自动转为数据流 HLS 代码，并观察 ReuseFactor 参数对面积和延迟的调节作用。

## 实施步骤

1. 在独立 Python 环境中安装固定版本的 hls4ml，准备一个小型定点或量化 MNIST MLP。
2. 指定 backend='Vitis' 与器件 xczu5ev-sfvc784-1-i 生成 HLS 工程。
3. 设置两组不同的 ReuseFactor，运行 csim 与 csynth（可选跑 cosim），对比生成的 HLS 代码结构、DSP 用量与延迟。

## 验收标准

成功生成并综合 MNIST MLP 的 HLS 工程，能说明 ReuseFactor 与数据流架构的面积/吞吐权衡。

## 参考资料

- [hls4ml Setup 与 Vitis Backend 文档](https://fastmachinelearning.org/hls4ml/backend/vitis.html)：Vitis HLS 后端配置与支持算子
