# S4-01 工作区说明

- **所属阶段**：S4（AI 加速器体系结构（可与 S3 并行））
- **对应题号**：`S4-01`
- **工作区路径**：`s4/01_resnet18_profile/`
- **是否需要上板**：不需要（仅需电脑）

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 实验目标

锁定 torchvision ResNet-18（1×3×224×224），用 Python 统计各卷积与全连接层的 MAC、OP、权重字节、激活读写下界及残差活跃峰值

## 背景说明

先建立准确的逐层计算量与字节量清单，后面的 Roofline 和分块分析才有可靠输入。固定模型版本、输入尺寸与公式，可以保证同组同学的数据口径一致。

## 实施步骤

1. 加载 torchvision 的 ResNet-18（IMAGENET1K_V1），固定输入 1×3×224×224，记录权重文件哈希以防版本不一致。
2. 遍历全部 20 个 Conv2d 和 1 个 Linear（区分 groups、stride、kernel size），计算每层的 MAC、OP（2×MAC）、INT8 权重字节和输入/输出激活字节，核对整网总计约 1.814 GMAC（3.628 GOP）。
3. 沿残差支路追踪激活张量的生命周期（从生成到最后消费），计算片上缓存残差所需的峰值活跃字节（约 200 KiB），导出为 resnet18_layers.csv。

## 验收标准

生成可复现的 resnet18_layers.csv，整网 MAC/OP 与各层形状核对无误，标出残差活跃内存峰值所在层。

## 参考资料

- [Torchvision Models 文档](https://docs.pytorch.org/vision/stable/models.html)：锁定 ResNet-18 IMAGENET1K_V1 权重口径
