# S7-01 工作区说明

- **所属阶段**：S7（检测与分割模型）
- **对应题号**：`S7-01`
- **工作区路径**：`s7/01_det_profile/`
- **是否需要上板**：不需要（仅需电脑）

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 实验目标

锁定轻量检测模型（如 YOLOv8n / YOLO26n）与导出规格，统计逐层计算量，并用 ONNX CPU 跑通 letterbox 与后处理框级 golden

## 背景说明

先把输入尺寸、opset、后处理解码和坐标还原固定在 CPU 参考中，上板后若检测框偏移，便能快速判断问题在预处理还是加速器。

## 实施步骤

1. 锁定单一轻量检测模型、权重哈希、固定输入分辨率与 ONNX 导出选项（明确是否含 NMS / end2end），导出 ONNX 模型。
2. 复用 S4 的统计方式列出每层 MAC、激活大小与算子类型，标注哪些层卸载给自研加速器、哪些留在 ARM。
3. 编写 C++/Python CPU 参考程序：完成 letterbox 缩放、ONNX CPU 推理、框解码/NMS 与原图坐标还原，在固定测试图与小批 COCO 验证样本上导出框级 golden 与基准 mAP。

## 验收标准

整理出模型算子统计清单、可复现的框级 golden JSON 与 CPU 基准指标。

## 参考资料

- [Ultralytics Export 模式文档](https://docs.ultralytics.com/modes/export)：锁定 opset、imgsz 与导出结构
- [Ultralytics 中文：端到端无 NMS 检测指南](https://docs.ultralytics.com/zh/guides/end2end-detection)：对比端到端导出与传统 NMS 后处理
- [COCO 官方评估器（cocoeval.py）](https://github.com/cocodataset/cocoapi/blob/master/PythonAPI/pycocotools/cocoeval.py)：规范 mAP 评测口径
