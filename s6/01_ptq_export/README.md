# S6-01 工作区说明

- **所属阶段**：S6（分类模型）
- **对应题号**：`S6-01`
- **工作区路径**：`s6/01_ptq_export/`
- **是否需要上板**：不需要（仅需电脑）

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 实验目标

锁定分类模型（如 ResNet-18）与校准/验证划分，用 ORT 静态 QDQ 完成 INT8 量化，导出 weights.bin、manifest.json 与逐层 golden

## 背景说明

先建立确定、可复查的量化导出流程，把模型精度、张量布局、scale 与每层参考输出全部固定下来。

## 实施步骤

1. 锁定 FP32 checkpoint、标准预处理、校准集与验证集（如 500–1000 张固定划分），先测出 FP32 基线 Top-1 与 Top-5。
2. 使用 ONNX Runtime 静态 QDQ（权重 per-channel 对称 INT8、激活 per-tensor 对称 INT8）完成 PTQ，确认 Top-1 相对 FP32 绝对下降不超过 1 个百分点。
3. 编写导出脚本生成三类产物：按总线位宽对齐打包的 weights.bin；记录 schema 版本、层名、形状、opset、定点参数与文件 SHA-256 的 manifest.json；以及至少一张固定输入图的逐层浮点与整数 golden。

## 验收标准

生成完整的 QDQ 模型、weights.bin、manifest.json 与逐层 golden，精度达标且重复运行产物哈希一致。

## 参考资料

- [ONNX Runtime Quantization 文档](https://onnxruntime.ai/docs/performance/model-optimizations/quantization.html)：静态 QDQ 量化与逐层误差排查
- [PyTorch Quantization 迁移说明](https://docs.pytorch.org/docs/main/quantization)：了解 PyTorch 量化接口向 torchao 的迁移
