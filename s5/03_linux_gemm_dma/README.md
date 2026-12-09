# S5-03a / S5-03b 工作区说明

- **所属阶段**：S5（嵌入式 Linux 与系统集成）
- **对应题号**：`S5-03a`、`S5-03b`
- **工作区路径**：`s5/03_linux_gemm_dma/`
- **是否需要上板**：**需要 FZ5D 开发板上板**

> **说明**：本目录为该题的规范工作区。配套骨架代码与自动验收脚本将在推进至对应阶段时陆续补充；目前可直接在本目录存放你的实现代码、构建脚本与实验报告。

## 包含任务

### S5-03a [需上板]：通过薄 Platform Driver（DMA API）在 FZ5D Linux 下用 Python/NumPy 调用 S3/自研 GEMM 加速器并逐项比对

这是 S6–S9 模型上板运行时的基础链路：Python 准备张量，经驱动写入 DMA 物理连续缓冲，触发 PL 计算后取回结果并与 NumPy 比对。

**实施步骤：**

1. 阅读并针对当前内核（核对 vermagic）构建薄 platform driver：使用 dma_alloc_coherent 分配物理连续缓冲，在 ioctl 中校验 IP ID、检查 DMA 地址范围并启停硬件。
2. 确认设备树已预留足够的 CMA 空间（如 128 MiB），且 32-bit DMA 主口的访问范围落在低 2 GiB 窗口内（驱动相应设置 31-bit DMA mask）。
3. 在板上加载驱动模块（insmod），运行 Python 封装脚本生成随机 INT8 矩阵 A、B，经驱动送入 GEMM 加速器，将返回的 INT32 矩阵 C 与 NumPy (A.astype(np.int32) @ B.astype(np.int32)) 逐元素比对。
4. 补充非对齐尾块尺寸及连续 10 次重复调用测试，确认无内存泄漏与状态残留。

**验收标准：** 多组尺寸与连续调用结果与 NumPy 100% 一致，dmesg 无 DMA 或缓存异常。

**参考资料：**

- [Linux Kernel Docs：Dynamic DMA Mapping Guide（DMA-API HOWTO）](https://docs.kernel.org/core-api/dma-api-howto.html)：coherent 与 streaming DMA API 标准用法

### S5-03b [需上板]：三口径性能剖析：分别测量端到端墙钟、PL 硬件忙周期与有效载荷带宽，并将实测点补回 S4 的 FZ5D Roofline 图

将 S4 的理论模型与 S5 的实板数据衔接起来，弄清软件封装、数据拷贝、系统调用和 PL 计算各自占用了多少时间。

**实施步骤：**

1. 在任务 5 的测试脚本中固定矩阵规模（例如 256×512 @ 512×128，预热后跑 10 次取中位数与均值），同时记录端到端墙钟时间、PL 忙周期与单次有效载荷字节数。
2. 分别换算端到端有效算力（GMAC/s）、PL 纯计算算力（TOPS）与应用有效载荷带宽（GB/s），并单独测一段内存拷贝耗时，把 memcpy 与 PL 时间拆开。
3. 将实测点补画到 S4 的 FZ5D Roofline 图中，写一段简要分析，说明当前距离双 HP 8.0 GB/s 上限和 512 GOPS 算力上限的差距主要来自哪里。

**验收标准：** 完成包含三口径数据的性能剖析报告及更新后的 FZ5D Roofline 图，明确指出当前主要瓶颈。

**参考资料：**

- [AMD XRT Execution Model（了解正规商业运行时架构）](https://github.com/Xilinx/XRT/blob/master/src/runtime_src/doc/toc/execution-model.rst)：对比自研薄驱动与 XRT/zocl 运行时的设计差异
